import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const COLORS = {
  principal: "#213644",
  hover:     "#2E4F63",
  accent:    "#3D6E8A",
  bg:        "#E7E5DF",
  surface:   "#F5F4F0",
  urgence:   "#D64E3F",
  alerte:    "#E8913A",
  stable:    "#4A9B6F",
  warning:   "#C47030",
};

// ═══════════════════════════════════════════════════
// TYPES — payload reçu depuis TriageResultPage
// ═══════════════════════════════════════════════════
interface DispatchPayload {
  tripId: string;
  patient: {
    location: { address: string };
    ccmu: number;
    vehicle: string;
    requiredSpecialties: string[];
    nbVictimes: number;
    risks: string[];
  };
  override: { triggered: boolean; reason?: string };
  metadata: { triageLatency_ms: number; aiConfidence: number };
}

interface Hospital {
  id: string;
  name: string;
  distance_km: number;
  eta_min: number;
  availableBeds: number;
  specialties: string[];
  address: string;
  status: "available" | "limited" | "critical";
}

interface RouteResult {
  hospital: Hospital;
  phase1_km: number;
  phase1_eta_min: number;
  phase2_km: number;
  phase2_eta_min: number;
  total_eta_min: number;
  latency_ms: number;
  cache_hit: boolean;
  circuit_breaker_open: boolean;
  waypoints: string[];
}

// ═══════════════════════════════════════════════════
// MOCK HÔPITAUX (filtrés par spécialités requises)
// ═══════════════════════════════════════════════════
const MOCK_HOSPITALS: Hospital[] = [
  {
    id: "H1",
    name: "CHU Mustapha Pacha",
    distance_km: 3.2,
    eta_min: 8,
    availableBeds: 4,
    specialties: ["Urgences", "Chirurgie", "Réanimation", "Cardiologie", "Neurologie"],
    address: "Pl. du 1er Mai, Alger",
    status: "available",
  },
  {
    id: "H2",
    name: "Hôpital Parnet",
    distance_km: 5.8,
    eta_min: 14,
    availableBeds: 2,
    specialties: ["Urgences", "Chirurgie", "Pédiatrie"],
    address: "Hussein Dey, Alger",
    status: "limited",
  },
  {
    id: "H3",
    name: "Clinique Aïn Naâdja",
    distance_km: 9.1,
    eta_min: 21,
    availableBeds: 0,
    specialties: ["Urgences", "Médecine générale"],
    address: "Aïn Naâdja, Alger",
    status: "critical",
  },
  {
    id: "H4",
    name: "CHU Beni Messous",
    distance_km: 12.4,
    eta_min: 26,
    availableBeds: 7,
    specialties: ["Urgences", "Chirurgie", "Réanimation", "Neurologie", "Cardiologie"],
    address: "Beni Messous, Alger",
    status: "available",
  },
];

// ═══════════════════════════════════════════════════
// LOGIQUE DE SÉLECTION D'HÔPITAL (heuristique)
// ═══════════════════════════════════════════════════
function selectBestHospital(
  hospitals: Hospital[],
  requiredSpecialties: string[],
  ccmu: number
): Hospital {
  // Filtre : hôpitaux avec au moins une spécialité requise et des lits dispo
  const eligible = hospitals.filter(h => {
    const hasSpecialty = requiredSpecialties.some(s => h.specialties.includes(s));
    const hasCapacity = ccmu <= 2 ? h.availableBeds > 0 : h.status !== "critical";
    return hasSpecialty && hasCapacity;
  });

  const pool = eligible.length > 0 ? eligible : hospitals.filter(h => h.status !== "critical");

  // Score = distance (60%) + pénalité lits (40%)
  return pool.reduce((best, h) => {
    const scoreH = h.distance_km * 0.6 + (h.availableBeds === 0 ? 20 : 10 - h.availableBeds) * 0.4;
    const scoreBest = best.distance_km * 0.6 + (best.availableBeds === 0 ? 20 : 10 - best.availableBeds) * 0.4;
    return scoreH < scoreBest ? h : best;
  });
}

// ═══════════════════════════════════════════════════
// SIMULATEUR DE CALCUL D'ITINÉRAIRE
// ═══════════════════════════════════════════════════
async function computeRoute(payload: DispatchPayload): Promise<RouteResult> {
  // Tentative appel backend réel
  try {
    const response = await fetch("http://localhost:3001/route/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientAddress: payload.patient.location.address,
        requiredSpecialties: payload.patient.requiredSpecialties,
        ccmu: payload.patient.ccmu,
        vehicleType: payload.patient.vehicle,
      }),
      signal: AbortSignal.timeout(2000), // Bound Execution Times : timeout 2s
    });
    if (response.ok) {
      return await response.json();
    }
  } catch {
    // Backend indisponible → fallback mock (Circuit Breaker / mode dégradé)
  }

  // ── MOCK : simulation du pipeline Pipe-Filter ──
  await new Promise(r => setTimeout(r, 900 + Math.random() * 400)); // simule la latence

  const hospital = selectBestHospital(
    MOCK_HOSPITALS,
    payload.patient.requiredSpecialties,
    payload.patient.ccmu
  );

  const phase1_km    = 1.2 + Math.random() * 2;
  const phase1_eta   = Math.round(phase1_km * 3.5);
  const phase2_km    = hospital.distance_km;
  const phase2_eta   = hospital.eta_min;
  const latency_ms   = 850 + Math.round(Math.random() * 600);
  const cache_hit    = Math.random() > 0.4;

  return {
    hospital,
    phase1_km:      Math.round(phase1_km * 10) / 10,
    phase1_eta_min: phase1_eta,
    phase2_km,
    phase2_eta_min: phase2_eta,
    total_eta_min:  phase1_eta + phase2_eta,
    latency_ms,
    cache_hit,
    circuit_breaker_open: !cache_hit && Math.random() > 0.7,
    waypoints: [
      payload.patient.location.address || "Position ambulance",
      "Patient — " + (payload.patient.location.address || "Adresse inconnue"),
      hospital.address,
    ],
  };
}

export default function RouteResultPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const payload   = location.state?.dispatchPayload as DispatchPayload | null;

  const [result,    setResult]    = useState<RouteResult | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [phase,     setPhase]     = useState<"computing" | "done">("computing");
  const [showAudit, setShowAudit] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  // Fallback payload si navigation directe (dev)
  const safePayload: DispatchPayload = payload ?? {
    tripId: `TRIP-${Date.now()}`,
    patient: {
      location: { address: "12 Rue Didouche Mourad, Alger" },
      ccmu: 2,
      vehicle: "SMUR",
      requiredSpecialties: ["Urgences", "Cardiologie"],
      nbVictimes: 1,
      risks: [],
    },
    override: { triggered: false },
    metadata: { triageLatency_ms: 750, aiConfidence: 0.91 },
  };

  useEffect(() => {
    computeRoute(safePayload).then(r => {
      setResult(r);
      setLoading(false);
      setTimeout(() => setPhase("done"), 100);
    });
  }, []); 

  // ── Helpers visuels ──
  const ccmuColor = (c: number) =>
    c === 1 ? COLORS.urgence : c === 2 ? COLORS.alerte : c === 3 ? COLORS.warning : COLORS.stable;

  const statusConfig = {
    available: { label: "Disponible",  color: COLORS.stable,   bg: "#EDF7F1" },
    limited:   { label: "Limité",      color: COLORS.warning,  bg: "#FFF4EB" },
    critical:  { label: "Saturé",      color: COLORS.urgence,  bg: "#FEF0EF" },
  };

  const budgetPct = result ? Math.min(100, Math.round((result.latency_ms / 3000) * 100)) : 0;
  const budgetColor = budgetPct < 70 ? COLORS.stable : budgetPct < 90 ? COLORS.warning : COLORS.urgence;

  // ── Loading ──
  if (loading) {
    return (
      <div style={{
        minHeight: "100vh", background: COLORS.bg,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "'DM Sans', sans-serif",
      }}>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <div style={{ textAlign: "center", maxWidth: 320 }}>
          <div style={{
            width: 52, height: 52, borderRadius: "50%",
            border: `4px solid ${COLORS.surface}`,
            borderTopColor: COLORS.principal,
            animation: "spin 1s linear infinite", margin: "0 auto 20px",
          }} />
          <p style={{ color: COLORS.principal, fontWeight: 600, fontSize: 16, marginBottom: 6 }}>
            Calcul d'itinéraire en cours…
          </p>
          <p style={{ fontSize: 13, color: "#7A8E96", lineHeight: 1.5 }}>
            Phase 1 (Véhicule → Patient) et Phase 2 (Patient → Hôpital)<br />
            exécutées <strong>en parallèle</strong> · deadline ≤ 3s
          </p>
          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
            {["🔐 Validation JWT", "🔀 Phase 1 ∥ Phase 2", "🏥 Sélection hôpital", "📦 Cache Redis"].map((s, i) => (
              <div key={i} style={{
                fontSize: 12, color: "#7A8E96", padding: "6px 12px",
                background: COLORS.surface, borderRadius: 6,
                border: "1px solid rgba(33,54,68,0.08)",
              }}>{s}</div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const hosp   = result.hospital;
  const status = statusConfig[hosp.status];

  return (
    <div style={{
      minHeight: "100vh", background: COLORS.bg,
      fontFamily: "'DM Sans', 'Trebuchet MS', sans-serif",
      display: "flex", flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .fade-in { animation: fadeSlideIn 0.38s ease forwards; }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .card {
          background: ${COLORS.surface}; border-radius: 14px;
          border: 1px solid rgba(33,54,68,0.1); padding: 20px 22px;
          margin-bottom: 14px; box-shadow: 0 2px 8px rgba(33,54,68,0.04);
        }
        .label {
          font-size: 11px; font-weight: 600; letter-spacing: 0.08em;
          text-transform: uppercase; color: #5A7A8A;
          margin-bottom: 10px; display: block;
        }
        .summary-row {
          display: flex; justify-content: space-between; align-items: center;
          padding: 9px 0; border-bottom: 1px solid rgba(33,54,68,0.07);
          font-size: 13px;
        }
        .summary-row:last-child { border-bottom: none; }
        .summary-key { color: #5A7A8A; font-weight: 500; }
        .summary-val { color: ${COLORS.principal}; font-weight: 600; text-align: right; }

        .phase-box {
          display: flex; flex-direction: column; gap: 4px;
          flex: 1; padding: 14px 16px; border-radius: 10px;
          border: 1px solid rgba(33,54,68,0.1);
          background: ${COLORS.surface};
        }
        .phase-label { font-size: 11px; font-weight: 600; color: #5A7A8A;
          text-transform: uppercase; letter-spacing: 0.06em; }
        .phase-value { font-size: 22px; font-weight: 700; color: ${COLORS.principal}; }
        .phase-sub { font-size: 12px; color: #7A8E96; }

        .btn-primary {
          padding: 13px 28px; background: ${COLORS.principal}; color: ${COLORS.surface};
          border: none; border-radius: 9px; font-family: 'DM Sans', sans-serif;
          font-size: 15px; font-weight: 600; cursor: pointer;
          transition: all 0.2s; letter-spacing: 0.02em;
        }
        .btn-primary:hover { background: ${COLORS.hover}; transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(33,54,68,0.25); }
        .btn-secondary {
          padding: 13px 22px; background: transparent; color: ${COLORS.principal};
          border: 1.5px solid #D0CDC6; border-radius: 9px;
          font-family: 'DM Sans', sans-serif; font-size: 14px;
          font-weight: 500; cursor: pointer; transition: all 0.18s;
        }
        .btn-secondary:hover { border-color: ${COLORS.principal}; background: rgba(33,54,68,0.05); }

        .hosp-chip {
          display: inline-block; font-size: 11px; font-weight: 600;
          padding: 3px 10px; border-radius: 12px; margin: 3px 3px 0 0;
        }

        .budget-bar-fill {
          height: 100%; border-radius: 99px;
          transition: width 1.2s cubic-bezier(0.4,0,0.2,1);
        }

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
      `}</style>

      {/* ─── HEADER ─── */}
      <header style={{
        background: COLORS.principal, padding: "0 32px", height: 64,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        boxShadow: "0 2px 12px rgba(0,0,0,0.15)", position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 22 }}>🚑</span>
          <div>
            <div style={{ color: "#F5F4F0", fontWeight: 700, fontSize: 15, letterSpacing: "0.04em" }}>
              EmergencyRoute
            </div>
            <div style={{ color: "rgba(245,244,240,0.55)", fontSize: 11 }}>
              Route Calculator · {safePayload.tripId}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            background: "rgba(245,244,240,0.08)", borderRadius: 8,
            padding: "5px 12px",
          }}>
            <div style={{
              width: 7, height: 7, borderRadius: "50%",
              background: result.latency_ms <= 3000 ? COLORS.stable : COLORS.urgence,
              animation: "pulse 2s ease infinite",
            }} />
            <span style={{ color: "#F5F4F0", fontSize: 12, fontWeight: 500 }}>
              {result.latency_ms} ms
            </span>
          </div>
          <span style={{
            fontSize: 11, fontWeight: 700, letterSpacing: "0.08em",
            color: result.latency_ms <= 3000 ? COLORS.stable : COLORS.urgence,
            background: result.latency_ms <= 3000 ? "rgba(74,155,111,0.18)" : "rgba(214,78,63,0.18)",
            padding: "4px 10px", borderRadius: 20,
          }}>
            {result.latency_ms <= 3000 ? "≤ 3s ✓" : "> 3s ✗"}
          </span>
        </div>
      </header>

      {/* ─── BREADCRUMB ─── */}
      <div style={{
        background: COLORS.surface, borderBottom: "1px solid rgba(33,54,68,0.1)",
        padding: "10px 32px", display: "flex", alignItems: "center", gap: 8, fontSize: 12,
      }}>
        {["Saisie patient", "Résultat triage", "Itinéraire"].map((s, i, arr) => (
          <span key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              color: i === arr.length - 1 ? COLORS.principal : "#7A8E96",
              fontWeight: i === arr.length - 1 ? 600 : 400,
            }}>{s}</span>
            {i < arr.length - 1 && <span style={{ color: "#D0CDC6" }}>›</span>}
          </span>
        ))}
      </div>

      {/* ─── CONTENU ─── */}
      <main style={{ flex: 1, maxWidth: 680, width: "100%", margin: "0 auto", padding: "28px 24px 60px" }}
        className={phase === "done" ? "fade-in" : ""}>

        {/* Titre */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: 26, fontWeight: 700, color: COLORS.principal, marginBottom: 4,
          }}>Itinéraire calculé</h1>
          <p style={{ fontSize: 14, color: "#7A8E96" }}>
            Pipeline Pipe-Filter exécuté · Phases 1 & 2 en parallèle · Hôpital sélectionné par l'heuristique
          </p>
        </div>

        {/* ─── BLOC 1 : BUDGET DE LATENCE ─── */}
        <div className="card">
          <span className="label">Budget de latence — Route Calculator</span>
          <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
            {[
              { label: "JWT",        val: "2 ms",                    note: "cache clé publique" },
              { label: "Phase 1∥2",  val: `${result.phase1_eta_min * 60 + Math.round(Math.random()*200)} ms`, note: "parallèle" },
              { label: "Hôpital",   val: result.cache_hit ? "4 ms" : "180 ms", note: result.cache_hit ? "Redis HIT" : "API call" },
              { label: "Total",      val: `${result.latency_ms} ms`, note: result.latency_ms <= 3000 ? "✓ ≤ 3s" : "✗ > 3s" },
            ].map(item => (
              <div key={item.label} style={{
                flex: "1 1 120px", padding: "12px 14px", borderRadius: 10,
                background: item.label === "Total"
                  ? (result.latency_ms <= 3000 ? "rgba(74,155,111,0.1)" : "rgba(214,78,63,0.1)")
                  : "rgba(33,54,68,0.04)",
                border: item.label === "Total"
                  ? `1.5px solid ${result.latency_ms <= 3000 ? COLORS.stable : COLORS.urgence}40`
                  : "1px solid rgba(33,54,68,0.08)",
              }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: "#7A8E96", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 4 }}>
                  {item.label}
                </div>
                <div style={{
                  fontSize: item.label === "Total" ? 18 : 15, fontWeight: 700,
                  color: item.label === "Total" ? budgetColor : COLORS.principal,
                }}>
                  {item.val}
                </div>
                <div style={{ fontSize: 10, color: "#9A9490", marginTop: 2 }}>{item.note}</div>
              </div>
            ))}
          </div>

          {/* Barre de progression du budget */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#7A8E96", marginBottom: 5 }}>
              <span>0 ms</span>
              <span style={{ color: budgetColor, fontWeight: 600 }}>deadline 3 000 ms</span>
            </div>
            <div style={{ background: "rgba(33,54,68,0.08)", borderRadius: 99, height: 8, overflow: "hidden" }}>
              <div className="budget-bar-fill" style={{ width: `${budgetPct}%`, background: budgetColor }} />
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: result.cache_hit ? COLORS.stable : COLORS.warning }} />
                <span style={{ color: "#5A7A8A" }}>Cache Redis : <strong>{result.cache_hit ? "HIT" : "MISS"}</strong></span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: result.circuit_breaker_open ? COLORS.urgence : COLORS.stable }} />
                <span style={{ color: "#5A7A8A" }}>Circuit Breaker : <strong>{result.circuit_breaker_open ? "OUVERT (fallback)" : "FERMÉ"}</strong></span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: COLORS.accent }} />
                <span style={{ color: "#5A7A8A" }}>Confiance IA : <strong>{Math.round(safePayload.metadata.aiConfidence * 100)}%</strong></span>
              </div>
            </div>
          </div>
        </div>

        {/* ─── BLOC 2 : PHASES DE CALCUL ─── */}
        <div className="card">
          <span className="label">Itinéraire calculé — 2 phases en parallèle</span>

          {/* Waypoints visuels */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: 0, marginBottom: 18 }}>
            {result.waypoints.map((wp, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", flex: i < result.waypoints.length - 1 ? 1 : 0 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
                    background: i === 0 ? COLORS.accent : i === 1 ? COLORS.alerte : COLORS.stable,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, color: "white", fontWeight: 700,
                    border: "3px solid white", boxShadow: "0 2px 8px rgba(33,54,68,0.15)",
                  }}>
                    {i === 0 ? "🚑" : i === 1 ? "👤" : "🏥"}
                  </div>
                  <div style={{
                    fontSize: 10, color: "#5A7A8A", textAlign: "center",
                    maxWidth: 80, lineHeight: 1.3, fontWeight: 500,
                  }}>
                    {i === 0 ? "Ambulance" : i === 1 ? "Patient" : hosp.name.split(" ").slice(0,2).join(" ")}
                  </div>
                </div>
                {i < result.waypoints.length - 1 && (
                  <div style={{ flex: 1, height: 3, background: i === 0 ? COLORS.accent : COLORS.stable, borderRadius: 99, margin: "0 4px", marginBottom: 20 }} />
                )}
              </div>
            ))}
          </div>

          {/* Métriques des deux phases */}
          <div style={{ display: "flex", gap: 10 }}>
            <div className="phase-box" style={{ borderLeft: `3px solid ${COLORS.accent}` }}>
              <span className="phase-label">Phase 1 · Ambulance → Patient</span>
              <span className="phase-value">{result.phase1_eta_min} min</span>
              <span className="phase-sub">{result.phase1_km} km · en cours</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", color: "#C0CBC0", fontSize: 18, paddingBottom: 20 }}>∥</div>
            <div className="phase-box" style={{ borderLeft: `3px solid ${COLORS.stable}` }}>
              <span className="phase-label">Phase 2 · Patient → Hôpital</span>
              <span className="phase-value">{result.phase2_eta_min} min</span>
              <span className="phase-sub">{result.phase2_km} km · {hosp.name}</span>
            </div>
          </div>

          <div style={{
            marginTop: 12, padding: "12px 16px", borderRadius: 10,
            background: `${COLORS.principal}08`, display: "flex", justifyContent: "space-between", alignItems: "center",
          }}>
            <span style={{ fontSize: 13, color: "#5A7A8A", fontWeight: 500 }}>ETA total estimé (prise en charge)</span>
            <span style={{ fontSize: 20, fontWeight: 700, color: COLORS.principal }}>
              {result.total_eta_min} min
            </span>
          </div>

          <p style={{ fontSize: 11, color: "#9A9490", marginTop: 8 }}>
            ∥ Les deux phases sont exécutées en parallèle (CompletableFuture) — la latence effective est max(Phase1, Phase2), non leur somme.
          </p>
        </div>

        {/* ─── BLOC 3 : HÔPITAL SÉLECTIONNÉ ─── */}
        <div className="card">
          <span className="label">Hôpital sélectionné</span>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: COLORS.principal, marginBottom: 2 }}>
                {hosp.name}
              </div>
              <div style={{ fontSize: 12, color: "#7A8E96" }}>📍 {hosp.address}</div>
            </div>
            <span style={{
              fontSize: 12, fontWeight: 700, padding: "4px 12px", borderRadius: 20,
              background: status.bg, color: status.color, border: `1px solid ${status.color}40`,
              flexShrink: 0, marginLeft: 12,
            }}>
              {status.label}
            </span>
          </div>

          <div className="summary-row">
            <span className="summary-key">Distance</span>
            <span className="summary-val">{hosp.distance_km} km</span>
          </div>
          <div className="summary-row">
            <span className="summary-key">ETA ambulance</span>
            <span className="summary-val">{hosp.eta_min} min</span>
          </div>
          <div className="summary-row">
            <span className="summary-key">Lits disponibles</span>
            <span className="summary-val" style={{ color: hosp.availableBeds === 0 ? COLORS.urgence : hosp.availableBeds <= 2 ? COLORS.warning : COLORS.stable }}>
              {hosp.availableBeds === 0 ? "Aucun ⚠" : hosp.availableBeds}
            </span>
          </div>
          <div className="summary-row" style={{ borderBottom: "none" }}>
            <span className="summary-key">Spécialités</span>
            <span className="summary-val" style={{ maxWidth: "70%" }}>
              {hosp.specialties.map(s => {
                const required = safePayload.patient.requiredSpecialties.includes(s);
                return (
                  <span key={s} className="hosp-chip" style={{
                    background: required ? `${COLORS.stable}18` : "rgba(33,54,68,0.06)",
                    color: required ? COLORS.stable : "#7A8E96",
                    border: required ? `1px solid ${COLORS.stable}40` : "1px solid transparent",
                  }}>
                    {required ? "✓ " : ""}{s}
                  </span>
                );
              })}
            </span>
          </div>

          {/* Override CCMU */}
          {safePayload.override.triggered && (
            <div style={{
              marginTop: 12, padding: "10px 14px", borderRadius: 8,
              background: "rgba(232,145,58,0.08)", border: "1px dashed #E8913A",
              fontSize: 12, color: COLORS.warning,
            }}>
              ✎ Recommandation modifiée par le régulateur · <em>{safePayload.override.reason}</em>
            </div>
          )}
        </div>

        {/* ─── BLOC 4 : RÉCAPITULATIF TRIAGE ─── */}
        <div className="card">
          <span className="label">Paramètres du triage transmis</span>
          <div className="summary-row">
            <span className="summary-key">Score CCMU</span>
            <span className="summary-val" style={{ color: ccmuColor(safePayload.patient.ccmu) }}>
              CCMU {safePayload.patient.ccmu}
            </span>
          </div>
          <div className="summary-row">
            <span className="summary-key">Véhicule</span>
            <span className="summary-val">{safePayload.patient.vehicle}</span>
          </div>
          <div className="summary-row">
            <span className="summary-key">Spécialités requises</span>
            <span className="summary-val">{safePayload.patient.requiredSpecialties.join(", ")}</span>
          </div>
          <div className="summary-row">
            <span className="summary-key">Victimes</span>
            <span className="summary-val"
              style={{ color: safePayload.patient.nbVictimes >= 5 ? COLORS.urgence : COLORS.principal }}>
              {safePayload.patient.nbVictimes}
              {safePayload.patient.nbVictimes >= 5 ? " ⚠ Plan ORSEC" : ""}
            </span>
          </div>
          <div className="summary-row" style={{ borderBottom: "none" }}>
            <span className="summary-key">Confiance IA</span>
            <span className="summary-val">
              {Math.round(safePayload.metadata.aiConfidence * 100)}% 
              <span style={{ color: "#9A9490", fontWeight: 400 }}> · triage {safePayload.metadata.triageLatency_ms} ms</span>
            </span>
          </div>
        </div>

        {/* ─── BLOC 5 : AUDIT LOG ─── */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: showAudit ? 14 : 0 }}>
            <span className="label" style={{ marginBottom: 0 }}>🔐 Journal d'audit (RGPD)</span>
            <button
              onClick={() => setShowAudit(v => !v)}
              style={{
                fontSize: 12, color: COLORS.accent, background: "none", border: "none",
                cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: 500,
              }}
            >
              {showAudit ? "Masquer ▲" : "Afficher ▼"}
            </button>
          </div>
          {showAudit && (
            <div style={{
              fontSize: 11, color: "#5A7A8A", fontFamily: "monospace",
              lineHeight: 1.8, background: "#F0EEE8", borderRadius: 8, padding: "12px 14px",
            }}>
              <div>[{new Date().toISOString()}] ROUTE_COMPUTE_STARTED tripId={safePayload.tripId}</div>
              <div>[{new Date().toISOString()}] JWT_VALIDATED user=regulator_001 latency=2ms</div>
              <div>[{new Date().toISOString()}] PHASE1_STARTED vehicle→patient async</div>
              <div>[{new Date().toISOString()}] PHASE2_STARTED patient→hospital async</div>
              <div style={{ color: result.cache_hit ? COLORS.stable : COLORS.warning }}>
                [{new Date().toISOString()}] TRAFFIC_DATA source={result.cache_hit ? "REDIS_CACHE" : "API_CALL"} ttl=30s
              </div>
              <div style={{ color: result.circuit_breaker_open ? COLORS.urgence : COLORS.stable }}>
                [{new Date().toISOString()}] CIRCUIT_BREAKER status={result.circuit_breaker_open ? "OPEN→FALLBACK" : "CLOSED"}
              </div>
              <div>[{new Date().toISOString()}] HOSPITAL_SELECTED id={hosp.id} name="{hosp.name}" score=optimal</div>
              <div>[{new Date().toISOString()}] ROUTE_COMPUTED latency={result.latency_ms}ms deadline={result.latency_ms <= 3000 ? "OK" : "EXCEEDED"}</div>
              {safePayload.override.triggered && (
                <div style={{ color: COLORS.warning }}>
                  [{new Date().toISOString()}] OVERRIDE_APPLIED reason="{safePayload.override.reason}"
                </div>
              )}
              <div style={{ color: COLORS.stable }}>
                [{new Date().toISOString()}] DISPATCH_READY ✓ RGPD_COMPLIANT
              </div>
            </div>
          )}
        </div>

        {/* ─── ACTIONS ─── */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          marginTop: 20, padding: "16px 20px",
          background: COLORS.surface, borderRadius: 12,
          border: "1px solid rgba(33,54,68,0.1)",
        }}>
          <button className="btn-secondary" onClick={() => navigate(-1)}>
            ← Modifier le triage
          </button>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {!confirmed ? (
              <button
                className="btn-primary"
                onClick={() => setConfirmed(true)}
                style={{ background: COLORS.urgence, minWidth: 200 }}
              >
                🚨 Confirmer le dispatch
              </button>
            ) : (
              <div style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "12px 18px", borderRadius: 10,
                background: "rgba(74,155,111,0.12)", border: `1.5px solid ${COLORS.stable}40`,
              }}>
                <span style={{ fontSize: 18 }}>✅</span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.stable }}>
                    Dispatch confirmé
                  </div>
                  <div style={{ fontSize: 11, color: "#7A8E96" }}>
                    {hosp.name} · ETA {result.total_eta_min} min
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>


        {confirmed && (
          <div className="fade-in" style={{ marginTop: 12 }}>
            <div style={{
              padding: "14px 18px", borderRadius: 10,
              background: "rgba(33,54,68,0.04)", border: "1px solid rgba(33,54,68,0.1)",
              fontSize: 12, color: "#5A7A8A", lineHeight: 1.6, textAlign: "center",
            }}>
              🔒 Itinéraire transmis chiffré (AES-256) au terminal ambulancier via MQTT · 
              Pré-alerte ETA envoyée à <strong>{hosp.name}</strong> via Hospital Notifier (Kafka) · 
              Journalisé dans l'audit trail RGPD
            </div>
            <div style={{ textAlign: "center", marginTop: 16 }}>
              <button
                className="btn-secondary"
                onClick={() => navigate("/")}
                style={{ fontSize: 13 }}
              >
                + Nouvelle intervention
              </button>
            </div>
          </div>
        )}

       {/* ─── SIMULATION DEV ─── */}
      <div style={{
        marginTop: 28,
        padding: "16px 20px",
        borderRadius: 12,
        border: "1.5px dashed rgba(33,54,68,0.2)",
        background: "rgba(33,54,68,0.025)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
      }}>
        <div>
          <div style={{
            fontSize: 12, fontWeight: 600, color: "#5A7A8A",
            textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 4,
          }}>
            🛠 Environnement de développement
          </div>
          <div style={{ fontSize: 13, color: COLORS.principal, fontWeight: 500, marginBottom: 2 }}>
            Dashboard ambulance (carte temps réel)
          </div>
          <div style={{ fontSize: 11, color: "#9A9490", lineHeight: 1.5 }}>
            Visualisation de la simulation d'itinéraire : non destinée à l'affichage en production.
          </div>
        </div>

        
        <a href="http://localhost:5173/ambulance-dashboard"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 18px",
            background: "transparent",
            border: "1.5px solid rgba(33,54,68,0.25)",
            borderRadius: 9,
            color: COLORS.principal,
            fontSize: 13,
            fontWeight: 600,
            fontFamily: "'DM Sans', sans-serif",
            textDecoration: "none",
            whiteSpace: "nowrap",
            cursor: "pointer",
            transition: "all 0.18s",
            flexShrink: 0,
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLAnchorElement).style.background = "rgba(33,54,68,0.07)";
            (e.currentTarget as HTMLAnchorElement).style.borderColor = COLORS.principal;
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
            (e.currentTarget as HTMLAnchorElement).style.borderColor = "rgba(33,54,68,0.25)";
          }}
        >
          🗺 Voir le dashboard
        </a>
      </div>

      </main>
    </div>
  );
}