import { useEffect, useRef, useCallback } from "react";

// ─── Map Viewport ────────────────────────────────────────────────────────────
// Defines the GPS bounding box that the 425×409 SVG canvas represents.
// Adjust bounds if you deploy to a different city.
const VIEWPORT = {
  bounds: { north: 36.780, south: 36.730, east: 3.075, west: 3.010 },
  svgWidth: 425,
  svgHeight: 409,
};

function gpsToSvg(lat, lng, vp = VIEWPORT) {
  const x = ((lng - vp.bounds.west) / (vp.bounds.east - vp.bounds.west)) * vp.svgWidth;
  const y = ((vp.bounds.north - lat) / (vp.bounds.north - vp.bounds.south)) * vp.svgHeight;
  return { x, y };
}

// ─── Build animation config from RouteOutputDto ───────────────────────────────
function buildConfig(route) {
  const wps = route.waypoints.map((wp) => ({ ...gpsToSvg(wp.lat, wp.lng), label: wp.label }));
  const hosp = gpsToSvg(route.hospital.lat, route.hospital.lng);

  // Phase 1: ambulance → patient (all waypoints up to and including the patient pickup)
  // Convention: waypoints[0] = ambulance start, waypoints[1] = patient, rest = hospital approach
  const pickupIdx = wps.findIndex((w) => w.label?.toLowerCase().includes("patient")) ?? 1;
  const splitIdx = pickupIdx < 1 ? 1 : pickupIdx;

  const P1_PATH = wps.slice(0, splitIdx + 1);
  const P2_PATH = [wps[splitIdx], ...wps.slice(splitIdx + 1), { ...hosp, label: "hospital" }];

  return {
    P1_PATH,
    P2_PATH,
    patientPos: wps[splitIdx],
    hospitalPos: hosp,
    // Real-world timing (minutes → seconds)
    P1_REAL_S: route.phase1_eta_min * 60,
    P2_REAL_S: route.phase2_eta_min * 60,
    TOT_REAL_S: route.total_eta_min * 60,
    phase1_km: route.phase1_km,
    phase2_km: route.phase2_km,
    total_km: route.phase1_km + route.phase2_km,
    hospitalName: route.hospital.name,
    hospitalAddress: route.hospital.address,
    availableBeds: route.hospital.availableBeds,
    specialties: route.hospital.specialties,
    hospitalStatus: route.hospital.status,
    latency_ms: route.latency_ms,
    cache_hit: route.cache_hit,
    circuit_breaker_open: route.circuit_breaker_open,
    traffic_level: route.traffic_level,
  };
}

// ─── Path helpers ─────────────────────────────────────────────────────────────
function pathLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++)
    l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return l;
}

function pathPos(pts, f) {
  const tot = pathLength(pts);
  let tgt = f * tot, gone = 0;
  for (let i = 1; i < pts.length; i++) {
    const b = pts[i - 1], a = pts[i];
    const dx = a.x - b.x, dy = a.y - b.y, seg = Math.hypot(dx, dy);
    if (gone + seg >= tgt) {
      const r = (tgt - gone) / seg;
      return { x: b.x + dx * r, y: b.y + dy * r, a: Math.atan2(dy, dx) * 180 / Math.PI };
    }
    gone += seg;
  }
  const a = pts[pts.length - 1], b = pts[pts.length - 2];
  return { x: a.x, y: a.y, a: Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI };
}

function svgPathD(pts) {
  return pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

// ─── Simulation timing constants (seconds of animation time) ─────────────────
const SIM_TOTAL  = 110;
const SIM_P1     = 44;
const SIM_PICKUP = 4;   // dwell at patient
const SIM_P2_START = SIM_P1 + SIM_PICKUP;

function fmt(s) {
  const m = Math.floor(Math.max(s, 0) / 60);
  const r = Math.floor(Math.max(s, 0) % 60);
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function trafficColor(level) {
  if (level === "high") return "#f59e0b";
  if (level === "unknown") return "#6b7280";
  return "#22c55e";
}
function trafficLabel(level) {
  if (level === "high") return "CHARGÉ";
  if (level === "unknown") return "INCONNU";
  return "FLUIDE";
}
function trafficDots(level) {
  const filled = level === "high" ? 4 : level === "unknown" ? 2 : 2;
  return [0, 1, 2, 3, 4].map((i) => i < filled ? trafficColor(level) : "#1c2940");
}
function statusBadge(status) {
  const map = {
    available: { bg: "#052e16", color: "#4ade80", border: "#166534", label: "DISPO" },
    limited:   { bg: "#431407", color: "#fb923c", border: "#9a3412", label: "LIMITÉ" },
    critical:  { bg: "#3f0d0d", color: "#f87171", border: "#991b1b", label: "CRITIQUE" },
  };
  return map[status] ?? map.available;
}

const DEMO_ROUTE = {
  hospital: {
    id: "chu-mustapha",
    name: "CHU Mustapha Pacha",
    distance_km: 6.8,
    eta_min: 12,
    availableBeds: 12,
    specialties: ["URGENCES", "CARDIO", "NEURO"],
    address: "Bd M. Belouizdad, Alger",
    status: "available",
    lat: 36.7385,
    lng: 3.0612,
  },
  phase1_km: 4.2,
  phase1_eta_min: 8,
  phase2_km: 6.8,
  phase2_eta_min: 12,
  total_eta_min: 20,
  latency_ms: 47,
  cache_hit: true,
  circuit_breaker_open: false,
  traffic_level: "normal",
  waypoints: [
    { label: "Ambulance", lat: 36.769, lng: 3.025 },
    { label: "Patient",   lat: 36.750, lng: 3.042 },
    { label: "Via",       lat: 36.750, lng: 3.055 },
    { label: "Via2",      lat: 36.742, lng: 3.055 },
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function AmbulanceDashboard({ route = DEMO_ROUTE }) {
  const rafRef     = useRef(null);
  const t0Ref      = useRef(Date.now());
  const trailRef   = useRef([]);
  const restartRef = useRef(null);

  // DOM refs (direct mutation inside rAF — avoids React re-render overhead)
  const refs = {
    clk:       useRef(null),
    phaseLbl:  useRef(null),
    etaEl:     useRef(null),
    p1tEl:     useRef(null),
    p2tEl:     useRef(null),
    pb1:       useRef(null),
    pb2:       useRef(null),
    distEl:    useRef(null),
    spdEl:     useRef(null),
    bphEl:     useRef(null),
    bdistEl:   useRef(null),
    bspdEl:    useRef(null),
    latEl:     useRef(null),
    sbarCb:    useRef(null),
    trafV:     useRef(null),
    // SVG elements
    amb:       useRef(null),
    patMkr:    useRef(null),
    patCore:   useRef(null),
    patRing:   useRef(null),
    trail:     useRef(null),
    rp1:       useRef(null),
    rp2:       useRef(null),
    // Hospital SVG group
    hospG:     useRef(null),
    patG:      useRef(null),
  };

  const cfg = buildConfig(route);

  const animate = useCallback(() => {
    const { P1_PATH, P2_PATH, patientPos, hospitalPos,
            P1_REAL_S, P2_REAL_S, TOT_REAL_S,
            phase1_km, phase2_km,
            traffic_level, latency_ms, circuit_breaker_open, cache_hit } = cfg;

    function set(ref, prop, val) { if (ref.current) ref.current[prop] = val; }
    function txt(ref, val)       { set(ref, "textContent", val); }
    function style(ref, prop, val) { if (ref.current) ref.current.style[prop] = val; }
    function attr(ref, a, v)     { if (ref.current) ref.current.setAttribute(a, v); }

    function frame() {
      const elapsed = (Date.now() - t0Ref.current) / 1000;
      const t = Math.min(elapsed, SIM_TOTAL);

      // Clock
      const now = new Date();
      txt(refs.clk, [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((v) => String(v).padStart(2, "0")).join(":"));

      // Circuit breaker status bar
      if (refs.sbarCb.current)
        refs.sbarCb.current.textContent = circuit_breaker_open ? "CB: OUVERT ⚠" : "CB: FERMÉ";

      const etaS = TOT_REAL_S * (1 - t / SIM_TOTAL);
      txt(refs.etaEl, fmt(etaS));

      let pos = { ...P1_PATH[0], a: 0 };
      let p1p = 0, p2p = 0, phase = "1/2", spd = 0;
      const total_km = phase1_km + phase2_km;

      if (t <= SIM_P1) {
        // ── Phase 1: ambulance → patient ──────────────────────────────────
        const f = t / SIM_P1;
        p1p = f;
        pos = pathPos(P1_PATH, f);
        spd = Math.round(68 + Math.sin(t * 0.8) * 18);
        trailRef.current.color = "#0ea5e9";
        const remaining = phase1_km * (1 - f);
        txt(refs.p1tEl, fmt(P1_REAL_S * (1 - f)));
        txt(refs.p2tEl, fmt(P2_REAL_S));
        txt(refs.distEl, remaining.toFixed(1));
        txt(refs.bdistEl, remaining.toFixed(1) + "km");
        if (refs.phaseLbl.current) {
          refs.phaseLbl.current.textContent = "PHASE 1 — VERS PATIENT";
          refs.phaseLbl.current.style.color = "#38bdf8";
        }
        phase = "1/2";
        style(refs.rp1, "opacity", "0.92");
        style(refs.rp2, "opacity", "0.35");
        style(refs.patMkr, "opacity", "1");

      } else if (t <= SIM_P2_START) {
        // ── Pickup dwell ──────────────────────────────────────────────────
        p1p = 1;
        pos = { ...patientPos, a: 0 };
        spd = 0;
        trailRef.current = [];
        txt(refs.p1tEl, "00:00");
        txt(refs.p2tEl, fmt(P2_REAL_S));
        txt(refs.distEl, phase2_km.toFixed(1));
        txt(refs.bdistEl, phase2_km.toFixed(1) + "km");
        if (refs.phaseLbl.current) {
          refs.phaseLbl.current.textContent = "■ PRISE EN CHARGE PATIENT";
          refs.phaseLbl.current.style.color = "#4ade80";
        }
        phase = "PCH";
        // Flicker patient marker
        if (refs.patCore.current)
          refs.patCore.current.setAttribute("fill", Math.floor(t * 6) % 2 ? "#22c55e" : "#15803d");

      } else {
        // ── Phase 2: patient → hospital ───────────────────────────────────
        const f = (t - SIM_P2_START) / (SIM_TOTAL - SIM_P2_START);
        p1p = 1;
        p2p = Math.min(f, 1);
        pos = pathPos(P2_PATH, Math.min(f, 1));
        spd = Math.round(54 + Math.sin(t * 0.55) * 14);
        trailRef.current.color = "#818cf8";
        const remaining = phase2_km * (1 - f);
        txt(refs.p1tEl, "00:00");
        txt(refs.p2tEl, fmt(P2_REAL_S * (1 - f)));
        txt(refs.distEl, remaining.toFixed(1));
        txt(refs.bdistEl, remaining.toFixed(1) + "km");
        if (refs.phaseLbl.current) {
          refs.phaseLbl.current.textContent = "PHASE 2 — VERS HÔPITAL";
          refs.phaseLbl.current.style.color = "#fbbf24";
        }
        phase = "2/2";
        style(refs.rp1, "opacity", "0.28");
        style(refs.rp2, "opacity", "0.92");
        style(refs.patMkr, "opacity", "0.3");
      }

      // Progress bars
      if (refs.pb1.current) refs.pb1.current.style.width = (p1p * 100) + "%";
      if (refs.pb2.current) refs.pb2.current.style.width = (p2p * 100) + "%";

      txt(refs.spdEl, spd);
      txt(refs.bspdEl, spd + " km/h");
      txt(refs.bphEl, phase);

      // Move ambulance
      attr(refs.amb, "transform",
        `translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)}) rotate(${(pos.a || 0).toFixed(1)})`);

      // Breadcrumb trail
      if (phase !== "PCH") {
        const trail = Array.isArray(trailRef.current) ? trailRef.current : [];
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(pos.x - last.x, pos.y - last.y) > 5) {
          trail.push({ x: pos.x, y: pos.y });
          if (trail.length > 14) trail.shift();
          trailRef.current = trail;
        }
        const color = trailRef.current.color || "#0ea5e9";
        if (refs.trail.current)
          refs.trail.current.innerHTML = trail.map((p, i) => {
            const op = ((i + 1) / trail.length) * 0.5;
            const r = 2.2 * ((i + 1) / trail.length);
            return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" opacity="${op.toFixed(2)}"/>`;
          }).join("");
      }

      // Latency flicker
      if (Math.random() < 0.025 && refs.latEl.current)
        refs.latEl.current.textContent = Math.round(latency_ms * (0.6 + Math.random() * 0.8)) + "ms";

      if (t < SIM_TOTAL) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        // ── Arrived ───────────────────────────────────────────────────────
        if (refs.phaseLbl.current) {
          refs.phaseLbl.current.textContent = "✓ ARRIVÉE À DESTINATION";
          refs.phaseLbl.current.style.color = "#4ade80";
        }
        if (refs.etaEl.current) {
          refs.etaEl.current.textContent = "00:00";
          refs.etaEl.current.style.color = "#4ade80";
        }
        txt(refs.bphEl, "ARR");
        txt(refs.spdEl, "0");
        txt(refs.bspdEl, "0 km/h");
        txt(refs.distEl, "0.0");
        txt(refs.bdistEl, "0.0km");
        attr(refs.amb, "transform",
          `translate(${hospitalPos.x.toFixed(1)},${hospitalPos.y.toFixed(1)}) rotate(0)`);

        restartRef.current = setTimeout(() => {
          t0Ref.current = Date.now();
          trailRef.current = [];
          style(refs.patMkr, "opacity", "1");
          if (refs.patCore.current) refs.patCore.current.setAttribute("fill", "#15803d");
          if (refs.etaEl.current) refs.etaEl.current.style.color = "#fbbf24";
          rafRef.current = requestAnimationFrame(frame);
        }, 4000);
      }
    }

    rafRef.current = requestAnimationFrame(frame);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    animate();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (restartRef.current) clearTimeout(restartRef.current);
    };
  }, [animate]);

  const { P1_PATH, P2_PATH, patientPos, hospitalPos,
          phase1_km, phase2_km,
          hospitalName, hospitalAddress, availableBeds, specialties, hospitalStatus,
          latency_ms, cache_hit, circuit_breaker_open, traffic_level } = cfg;

  const badge = statusBadge(hospitalStatus);
  const tDots = trafficDots(traffic_level);

  return (
    <div style={S.tablet}>
      {/* ── Status bar ── */}
      <div style={S.sbar}>
        <span style={S.sbarTitle}>■ SAMU 15 — MISSION EN COURS</span>
        <div style={S.sbarR}>
          <span ref={refs.sbarCb} style={{ color: "rgba(255,255,255,0.6)", fontFamily: "Courier New, monospace", fontSize: 10 }}>
            {circuit_breaker_open ? "CB: OUVERT ⚠" : "CB: FERMÉ"}
          </span>
          <span style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "rgba(255,255,255,0.82)" }}>▌▌▌ 4G</span>
          <span ref={refs.clk} style={S.sbarClock}>--:--:--</span>
        </div>
      </div>

      {/* ── Main area ── */}
      <div style={S.main}>

        {/* ── Map ── */}
        <div style={S.mapWrap}>
          {/* Top-left overlay */}
          <div style={S.mapTl}>
            <div style={{ fontFamily: "Courier New, monospace", fontSize: 9, color: "#60a5fa", lineHeight: 1.7 }}>
              36°45'22"N  3°03'31"E
            </div>
            <div ref={refs.phaseLbl} style={{ fontFamily: "Courier New, monospace", fontSize: 10, fontWeight: 700, color: "#38bdf8" }}>
              PHASE 1 — VERS PATIENT
            </div>
          </div>

          <svg width="425" height="409" style={{ display: "block" }}>
            <rect width="425" height="409" fill="#090e1b"/>

            {/* Minor grid */}
            <g stroke="#101827" strokeWidth="0.8">
              {[52,104,156,208,260,312,364].map(y=><line key={`hy${y}`} x1="0" y1={y} x2="425" y2={y}/>)}
              {[60,120,180,240,300,360].map(x=><line key={`vx${x}`} x1={x} y1="0" x2={x} y2="409"/>)}
            </g>

            {/* Major roads */}
            <g stroke="#152032" strokeWidth="6" strokeLinecap="round">
              <line x1="0" y1="104" x2="425" y2="104"/>
              <line x1="0" y1="312" x2="425" y2="312"/>
              <line x1="200" y1="0" x2="200" y2="409"/>
              <line x1="0" y1="25" x2="425" y2="320"/>
            </g>

            {/* City blocks */}
            <g fill="#0d1828" opacity="0.85">
              {[
                [5,5,50,42],[63,5,52,42],[63,56,52,42],[122,5,53,93],[203,5,33,93],
                [242,5,53,93],[303,5,52,93],[362,5,58,93],[5,112,50,39],[63,112,52,39],
                [122,112,53,39],[203,112,33,39],[242,112,53,39],[303,112,52,39],[362,112,58,39],
                [5,160,50,43],[63,160,52,43],[122,160,53,87],[203,160,33,43],[242,160,53,43],
                [303,160,52,43],[362,160,58,43],[5,212,50,43],[63,212,52,43],[203,212,33,43],
                [242,212,53,43],[303,212,52,43],[362,212,58,43],[5,264,110,42],[122,264,53,42],
                [203,264,33,42],[242,264,53,42],[303,264,52,42],[362,264,58,42],[5,320,165,34],
                [203,320,33,34],[242,320,53,34],[5,368,165,37],[203,368,33,37],[242,368,53,37],
              ].map(([x,y,w,h],i)=><rect key={i} x={x} y={y} width={w} height={h} rx="1"/>)}
            </g>

            {/* Green zones */}
            <rect x="63" y="160" width="52" height="43" rx="1" fill="#081a0e" opacity="0.9"/>
            <rect x="303" y="212" width="52" height="43" rx="1" fill="#081a0e" opacity="0.6"/>
            <rect x="122" y="160" width="53" height="87" rx="1" fill="#081a0e" opacity="0.4"/>

            {/* Route Phase 1 */}
            <path ref={refs.rp1} d={svgPathD(P1_PATH)}
              stroke="#0ea5e9" strokeWidth="5" fill="none"
              strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray="11 5" opacity="0.9">
              <animate attributeName="strokeDashoffset" values="0;-16" dur="0.7s" repeatCount="indefinite"/>
            </path>

            {/* Route Phase 2 */}
            <path ref={refs.rp2} d={svgPathD(P2_PATH)}
              stroke="#818cf8" strokeWidth="5" fill="none"
              strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray="11 5" opacity="0.38">
              <animate attributeName="strokeDashoffset" values="0;-16" dur="0.7s" repeatCount="indefinite"/>
            </path>

            {/* Hospital marker — GPS-projected */}
            <circle cx={hospitalPos.x} cy={hospitalPos.y} r="18" fill="#1e3a8a" opacity="0.3"/>
            <circle cx={hospitalPos.x} cy={hospitalPos.y} r="12" fill="#1d4ed8"/>
            <rect x={hospitalPos.x - 3} y={hospitalPos.y - 8} width="6" height="16" rx="1" fill="white"/>
            <rect x={hospitalPos.x - 8} y={hospitalPos.y - 3} width="16" height="6" rx="1" fill="white"/>
            <text x={hospitalPos.x} y={hospitalPos.y + 20} textAnchor="middle"
              fontFamily="'Courier New',monospace" fontSize="8" fill="#93c5fd">
              {hospitalName.split(" ").slice(0, 2).join(" ")}
            </text>

            {/* Patient marker — GPS-projected */}
            <g ref={refs.patMkr}>
              <circle ref={refs.patRing} cx={patientPos.x} cy={patientPos.y} r="8" fill="#22c55e" opacity="0.5">
                <animate attributeName="r" values="8;22;8" dur="2s" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="0.5;0;0.5" dur="2s" repeatCount="indefinite"/>
              </circle>
              <circle ref={refs.patCore} cx={patientPos.x} cy={patientPos.y} r="8" fill="#15803d"/>
              <text x={patientPos.x} y={patientPos.y} textAnchor="middle" dominantBaseline="central"
                fontFamily="'Courier New',monospace" fontSize="9" fontWeight="900" fill="white">P</text>
            </g>

            {/* Breadcrumb trail */}
            <g ref={refs.trail}/>

            {/* Ambulance */}
            <g ref={refs.amb} transform={`translate(${P1_PATH[0].x.toFixed(1)},${P1_PATH[0].y.toFixed(1)})`}>
              <circle cx="0" cy="0" r="18" fill="none" stroke="#ef4444" strokeWidth="1.2" opacity="0.3">
                <animate attributeName="r" values="16;28;16" dur="0.9s" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="0.45;0;0.45" dur="0.9s" repeatCount="indefinite"/>
              </circle>
              <rect x="-12" y="-8" width="24" height="16" rx="3" fill="white"/>
              <rect x="-12" y="-8" width="7" height="5" rx="1.5" fill="#ef4444">
                <animate attributeName="fill" values="#ef4444;#1d4ed8;#ef4444" dur="0.45s" repeatCount="indefinite"/>
              </rect>
              <rect x="5" y="-8" width="7" height="5" rx="1.5" fill="#1d4ed8">
                <animate attributeName="fill" values="#1d4ed8;#ef4444;#1d4ed8" dur="0.45s" repeatCount="indefinite"/>
              </rect>
              <rect x="-2" y="-5" width="4" height="10" rx="0.8" fill="#dc2626"/>
              <rect x="-5" y="-2" width="10" height="4" rx="0.8" fill="#dc2626"/>
              <circle cx="-8" cy="9" r="2.5" fill="#1e293b"/>
              <circle cx="8" cy="9" r="2.5" fill="#1e293b"/>
            </g>

            {/* Compass */}
            <g transform="translate(402,23)">
              <circle r="14" fill="#07090f" stroke="#1c3655" strokeWidth="1"/>
              <line x1="0" y1="-10" x2="0" y2="10" stroke="#1c3040" strokeWidth="1.5"/>
              <line x1="-10" y1="0" x2="10" y2="0" stroke="#1c3040" strokeWidth="1.5"/>
              <polygon points="0,-12 -3.5,-5 3.5,-5" fill="#dc2626"/>
              <text y="4" textAnchor="middle" dominantBaseline="central"
                fontFamily="'Courier New',monospace" fontSize="7" fill="#334155">N</text>
            </g>

            {/* Scale bar */}
            <g transform="translate(275,393)">
              <line x1="0" y1="0" x2="66" y2="0" stroke="#1c3040" strokeWidth="1.5"/>
              <line x1="0" y1="-4" x2="0" y2="4" stroke="#1c3040" strokeWidth="1.5"/>
              <line x1="66" y1="-4" x2="66" y2="4" stroke="#1c3040" strokeWidth="1.5"/>
              <text x="33" y="-6" textAnchor="middle"
                fontFamily="'Courier New',monospace" fontSize="8" fill="#334155">500 m</text>
            </g>

            <text x="212" y="402" textAnchor="middle"
              fontFamily="'Courier New',monospace" fontSize="7" fill="#1a2d45" letterSpacing="3">SIMULATION</text>
          </svg>

          {/* Speed box */}
          <div style={S.spdBox}>
            <div ref={refs.spdEl} style={S.spdBig}>78</div>
            <div style={S.spdU}>km/h</div>
          </div>

          {/* Latency box */}
          <div style={S.latBox}>
            <span style={{ color: "#22c55e" }}>■</span>{" "}
            <span ref={refs.latEl} style={{ color: "#60a5fa", fontFamily: "Courier New, monospace", fontSize: 8 }}>
              {latency_ms}ms
            </span>
            {" · "}{cache_hit ? "REDIS HIT" : "CACHE MISS"}
          </div>
        </div>

        {/* ── Info panel ── */}
        <div style={S.infoP}>

          {/* Hospital header */}
          <div style={S.hHdr}>
            <div style={S.hIco}>H+</div>
            <div style={{ flex: 1 }}>
              <div style={S.hName}>{hospitalName}</div>
              <div style={S.hAddr}>{hospitalAddress}</div>
            </div>
            <div style={{ ...S.badgeOk, background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
              {badge.label}
            </div>
          </div>

          {/* ETA */}
          <div style={S.etaBlk}>
            <div style={S.etaLbl}>ARRIVÉE ESTIMÉE</div>
            <div ref={refs.etaEl} style={S.etaNum}>{fmt(cfg.TOT_REAL_S)}</div>
            <div style={S.etaSubRow}>
              <span style={S.etaSub}>PH1 <span ref={refs.p1tEl} style={{ color: "#94a3b8" }}>{fmt(cfg.P1_REAL_S)}</span></span>
              <span style={S.etaSub}>PH2 <span ref={refs.p2tEl} style={{ color: "#94a3b8" }}>{fmt(cfg.P2_REAL_S)}</span></span>
            </div>
          </div>

          {/* Phase bars */}
          <div style={S.phBlk}>
            <div style={S.phRow}>
              <span style={S.phLbl}>PH1 VÉH→PAT</span>
              <div style={S.phBg}><div ref={refs.pb1} style={{ ...S.phFill, width: "0%", background: "#0ea5e9" }}/></div>
              <span style={S.phVal}>{phase1_km.toFixed(1)}km</span>
            </div>
            <div style={S.phRow}>
              <span style={S.phLbl}>PH2 PAT→HÔP</span>
              <div style={S.phBg}><div ref={refs.pb2} style={{ ...S.phFill, width: "0%", background: "#818cf8" }}/></div>
              <span style={S.phVal}>{phase2_km.toFixed(1)}km</span>
            </div>
          </div>

          {/* Stats row */}
          <div style={S.statsRow}>
            <div style={S.statC}>
              <div ref={refs.distEl} style={S.statV}>{(phase1_km + phase2_km).toFixed(1)}</div>
              <div style={S.statL}>KM REST.</div>
            </div>
            <div style={S.statC}>
              <div style={S.statV}>{availableBeds}</div>
              <div style={S.statL}>LITS</div>
            </div>
            <div style={S.statC}>
              <div ref={refs.trafV} style={{ ...S.statV, color: trafficColor(traffic_level) }}>
                {traffic_level === "normal" ? "NRM" : traffic_level === "high" ? "CHG" : "???"}
              </div>
              <div style={S.statL}>TRAFIC</div>
            </div>
          </div>

          {/* Patient */}
          <div style={S.patRow}>
            <div style={S.ccmuB}>3</div>
            <div>
              <div style={S.patL}>SCORE CCMU / ÉTAT PATIENT</div>
              <div style={S.patV}>Urgence relative — Surveillance</div>
            </div>
          </div>

          {/* Specialties */}
          <div>
            <div style={S.specsL}>SPÉCIALITÉS REQUISES</div>
            <div style={S.specsRow}>
              {specialties.map((s) => <span key={s} style={S.specTag}>{s}</span>)}
            </div>
          </div>

          {/* Traffic indicator */}
          <div style={S.trafRow}>
            <span style={S.trafL}>TRAFIC RÉSEAU</span>
            <div style={{ display: "flex", gap: 3 }}>
              {tDots.map((c, i) => <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: c }}/>)}
            </div>
            <span style={{ fontFamily: "Courier New, monospace", fontSize: 7, color: trafficColor(traffic_level), marginLeft: 5 }}>
              {trafficLabel(traffic_level)}
            </span>
          </div>

        </div>
      </div>

      {/* ── Bottom bar ── */}
      <div style={S.bbar}>
        <div style={S.bbarItem}>PHASE <span ref={refs.bphEl} style={S.bbarVal}>1/2</span></div>
        <div style={S.bbarSep}/>
        <div style={S.bbarItem}>DIST. <span ref={refs.bdistEl} style={S.bbarVal}>{(phase1_km + phase2_km).toFixed(1)}km</span></div>
        <div style={S.bbarSep}/>
        <div style={S.bbarItem}>VITESSE <span ref={refs.bspdEl} style={S.bbarVal}>78 km/h</span></div>
        <div style={S.bbarSep}/>
        <div style={S.bbarItem}>CAP <span style={S.bbarVal}>172° S</span></div>
        <div style={S.cbArea}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: circuit_breaker_open ? "#ef4444" : "#22c55e" }}/>
          <span style={{ fontFamily: "Courier New, monospace", fontSize: 8, color: "#334155" }}>
            CIRCUIT BREAKER:{" "}
            <span style={{ color: circuit_breaker_open ? "#ef4444" : "#22c55e" }}>
              {circuit_breaker_open ? "OUVERT" : "FERMÉ"}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Styles (inline — drop into CSS Modules if preferred) ────────────────────
const S = {
  tablet: {
    width: 700, height: 470,
    background: "#07090f",
    borderRadius: 20,
    border: "2.5px solid #1c2940",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
    display: "flex", flexDirection: "column",
    overflow: "hidden", flexShrink: 0,
    fontFamily: "'Courier New', monospace",
  },
  sbar: {
    height: 32, background: "#991b1b",
    display: "flex", alignItems: "center", padding: "0 14px", gap: 10,
    flexShrink: 0, borderBottom: "1px solid #7f1d1d",
  },
  sbarTitle: {
    fontFamily: "'Courier New',monospace", fontSize: 11,
    fontWeight: 700, color: "white", letterSpacing: 2.5,
  },
  sbarR: {
    marginLeft: "auto", display: "flex", alignItems: "center", gap: 12,
    fontFamily: "'Courier New',monospace", fontSize: 10, color: "rgba(255,255,255,0.82)",
  },
  sbarClock: {
    fontFamily: "'Courier New',monospace", fontSize: 13,
    fontWeight: 700, letterSpacing: 1.5, color: "rgba(255,255,255,0.82)",
  },
  main: { display: "flex", flex: 1, minHeight: 0 },
  mapWrap: { flex: "0 0 425px", position: "relative", background: "#090e1b", overflow: "hidden" },
  mapTl: {
    position: "absolute", top: 9, left: 9, zIndex: 5,
    background: "rgba(7,9,15,0.9)", border: "1px solid #1c3655",
    borderRadius: 5, padding: "5px 9px",
  },
  spdBox: {
    position: "absolute", bottom: 9, left: 9, zIndex: 5,
    background: "rgba(7,9,15,0.93)", border: "1px solid #1c3655",
    borderRadius: 5, padding: "5px 9px", textAlign: "center",
  },
  spdBig: { fontSize: 24, fontWeight: 700, color: "#4ade80", lineHeight: 1, fontFamily: "'Courier New',monospace" },
  spdU: { fontSize: 8, color: "#334155", fontFamily: "'Courier New',monospace" },
  latBox: {
    position: "absolute", bottom: 9, right: 9, zIndex: 5,
    background: "rgba(7,9,15,0.93)", border: "1px solid #1c3655",
    borderRadius: 4, padding: "3px 7px",
    fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155",
  },
  infoP: {
    flex: 1, background: "#0c1222", borderLeft: "1px solid #1c2940",
    padding: 11, display: "flex", flexDirection: "column", gap: 8, overflow: "hidden",
  },
  hHdr: { display: "flex", alignItems: "flex-start", gap: 7 },
  hIco: {
    width: 32, height: 32, background: "#1d4ed8", borderRadius: 6,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "'Courier New',monospace", fontSize: 13, fontWeight: 900, color: "white", flexShrink: 0,
  },
  hName: { fontFamily: "'Courier New',monospace", fontSize: 10, fontWeight: 700, color: "#e2e8f0", lineHeight: 1.3 },
  hAddr: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155", marginTop: 1 },
  badgeOk: {
    marginLeft: "auto", padding: "2px 7px", borderRadius: 3, flexShrink: 0,
    fontSize: 8, fontFamily: "'Courier New',monospace", fontWeight: 700, letterSpacing: 1,
  },
  etaBlk: {
    background: "#07090f", border: "1px solid #1c2940",
    borderRadius: 7, padding: "8px 11px", textAlign: "center",
  },
  etaLbl: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155", letterSpacing: 2 },
  etaNum: { fontFamily: "'Courier New',monospace", fontSize: 32, fontWeight: 700, color: "#fbbf24", letterSpacing: 3, lineHeight: 1.1 },
  etaSubRow: { display: "flex", justifyContent: "center", gap: 14, marginTop: 2 },
  etaSub: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155" },
  phBlk: { background: "#07090f", border: "1px solid #1c2940", borderRadius: 6, padding: "7px 9px" },
  phRow: { display: "flex", alignItems: "center", gap: 6, marginBottom: 5 },
  phLbl: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155", letterSpacing: 1, width: 62, flexShrink: 0 },
  phBg: { flex: 1, height: 4, background: "#1c2940", borderRadius: 2, overflow: "hidden" },
  phFill: { height: "100%", borderRadius: 2, transition: "width 0.4s linear" },
  phVal: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#475569", width: 32, textAlign: "right", flexShrink: 0 },
  statsRow: { display: "flex", gap: 6 },
  statC: {
    flex: 1, background: "#07090f", border: "1px solid #1c2940",
    borderRadius: 5, padding: "5px 4px", textAlign: "center",
  },
  statV: { fontFamily: "'Courier New',monospace", fontSize: 14, fontWeight: 700, color: "#e2e8f0" },
  statL: { fontFamily: "'Courier New',monospace", fontSize: 7, color: "#334155", letterSpacing: 1 },
  patRow: {
    display: "flex", alignItems: "center", gap: 7,
    background: "#07090f", border: "1px solid #1c2940", borderRadius: 5, padding: "6px 8px",
  },
  ccmuB: {
    width: 26, height: 26, background: "#7f1d1d", border: "1px solid #dc2626",
    borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "'Courier New',monospace", fontSize: 14, fontWeight: 900, color: "#fca5a5", flexShrink: 0,
  },
  patL: { fontFamily: "'Courier New',monospace", fontSize: 7, color: "#334155", letterSpacing: 1 },
  patV: { fontFamily: "'Courier New',monospace", fontSize: 9, color: "#cbd5e1" },
  specsL: { fontFamily: "'Courier New',monospace", fontSize: 7, color: "#334155", letterSpacing: 1, marginBottom: 3 },
  specsRow: { display: "flex", flexWrap: "wrap", gap: 3 },
  specTag: {
    padding: "2px 6px", borderRadius: 3, fontSize: 7,
    fontFamily: "'Courier New',monospace", background: "#0c1f38",
    color: "#7dd3fc", border: "1px solid #1d4ed8",
  },
  trafRow: { display: "flex", alignItems: "center", gap: 6 },
  trafL: { fontFamily: "'Courier New',monospace", fontSize: 7, color: "#334155", letterSpacing: 1 },
  bbar: {
    height: 29, background: "#040609", borderTop: "1px solid #1c2940",
    display: "flex", alignItems: "center", padding: "0 12px", gap: 12, flexShrink: 0,
  },
  bbarItem: { fontFamily: "'Courier New',monospace", fontSize: 8, color: "#334155", display: "flex", alignItems: "center", gap: 4 },
  bbarVal: { color: "#475569", fontWeight: 700 },
  bbarSep: { width: 1, height: 11, background: "#1c2940" },
  cbArea: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 4 },
};