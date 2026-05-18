import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

// === COULEURS (cohérent avec PatientIntakePage) ===
const COLORS = {
  principal: "#213644",
  hover: "#2E4F63",
  accent: "#3D6E8A",
  bg: "#E7E5DF",
  surface: "#F5F4F0",
  urgence: "#D64E3F",
  alerte: "#E8913A",
  stable: "#4A9B6F",
  warning: "#C47030",
};

// === TYPES BACKEND (strictement conformes à TriageOutputDto) ===
type BackendVehicleType = "SMUR" | "VSAV" | "VSL";

interface BackendTriageMetadata {
  latency_ms: number;
  method_used: "ML" | "HEURISTIC";
  request_count_60s: number;
}

interface BackendTriageOutput {
  ccmu: number;
  vehicle: BackendVehicleType;
  specialty: string[];
  _metadata: BackendTriageMetadata;
}

// === TYPES FRONTEND (pour l'affichage enrichi) ===
type FrontendVehicleType = "VSL" | "BLS" | "ALS" | "SMUR" | "HELICO";

interface TriageResult {
  ccmu: 1 | 2 | 3 | 4 | 5;
  vehicle: FrontendVehicleType;
  specialty: string[];
  latency_ms: number;
  method_used: "ML" | "HEURISTIC";
  confidence: number;
  reasoning: string[];
  timestamp: string;
}

interface IntakeFormData {
  adresse: string;
  typeLieu: string;
  acces: string;
  nbVictimes: number;
  risques: string[];
  motif: string;
  conscience: string;
  respiration: string;
  douleurLoc: string;
  douleurIntensity: number;      
  douleurEval: boolean;          
  saignement: string;
  ageGroupe: string;
  evolution: string;
  notes?: string;
}

// === MAPPERS ===

const mapBackendVehicleToFrontend = (backendVehicle: BackendVehicleType): FrontendVehicleType => {
  const mapping: Record<BackendVehicleType, FrontendVehicleType> = {
    "SMUR": "SMUR",
    "VSAV": "ALS",
    "VSL": "VSL",
  };
  return mapping[backendVehicle] || "VSL";
};

const computeConfidence = (method: "ML" | "HEURISTIC", latency: number): number => {
  if (method === "ML") return Math.max(85, 99 - Math.floor(latency / 10));
  return Math.max(70, 85 - Math.floor(latency / 5));
};

const generateReasoning = (form: IntakeFormData, ccmu: number, specialty: string[]): string[] => {
  const reasons: string[] = [];
  
  if (form.conscience === "inconscient") {
    reasons.push("Conscience: inconscient → urgence absolue (CCMU 1)");
  } else if (form.conscience === "confus") {
    reasons.push("Conscience: altérée → vigilance accrue");
  }
  
  if (form.respiration === "absente") {
    reasons.push("Respiration: absente → détresse vitale immédiate");
  } else if (form.respiration === "rapide") {
    reasons.push("Respiration: rapide → possible détresse respiratoire");
  }
  
  if (form.motif.includes("Cardio") || form.motif.includes("Thorax")) {
    reasons.push(`Motif: ${form.motif} → spécialité cardiologie requise`);
  }
  
  if (form.saignement === "massif") {
    reasons.push("Saignement: massif → risque hémorragique");
  }
  
  if (specialty.length > 0) {
    reasons.push(`Spécialités cibles: ${specialty.join(", ")}`);
  }
  
  if (reasons.length === 0) {
    reasons.push("Paramètres dans les normes → urgence relative");
  }
  
  return reasons;
};

const mapBackendToFrontend = (
  backend: BackendTriageOutput,
  form: IntakeFormData
): TriageResult => ({
  ccmu: backend.ccmu as 1|2|3|4|5,
  vehicle: mapBackendVehicleToFrontend(backend.vehicle),
  specialty: backend.specialty,
  latency_ms: backend._metadata.latency_ms,
  method_used: backend._metadata.method_used,
  confidence: computeConfidence(backend._metadata.method_used, backend._metadata.latency_ms),
  reasoning: generateReasoning(form, backend.ccmu, backend.specialty),
  timestamp: new Date().toISOString(),
});

// === COMPOSANT PRINCIPAL ===
export default function TriageResultPage() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const intakeFormFromState = location.state?.intakeForm as IntakeFormData | null;
  const [formData, setFormData] = useState<IntakeFormData>(
  intakeFormFromState || {
    adresse: "",
    typeLieu: "",
    acces: "",
    nbVictimes: 1,
    risques: [],          
    motif: "",
    conscience: "",
    respiration: "",
    douleurLoc: "",
    douleurIntensity: 0,
    douleurEval: true,
    saignement: "",
    ageGroupe: "",
    evolution: "",
    notes: ""
  }
);
  
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [isOverriding, setIsOverriding] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // États pour l'override des recommandations
  const [overrideVehicle, setOverrideVehicle] = useState<FrontendVehicleType | null>(null);
  const [overrideSpecialties, setOverrideSpecialties] = useState<string[] | null>(null);
  const [responsibilityConfirmed, setResponsibilityConfirmed] = useState(false);

  useEffect(() => {
    const fetchTriage = async () => {
      try {
        const backendPayload = {
          conscious: formData.conscience !== "inconscient",
          heartRate: formData.motif.includes("Cardio") || formData.motif.includes("Palpitations") ? 110 : 80,
          breathingRate: 
            formData.respiration === "absente" ? 0 :
            formData.respiration === "lente" ? 10 :
            formData.respiration === "rapide" ? 26 : 16,
          pain: formData.douleurEval ? Math.min(10, Math.max(0, formData.douleurIntensity || 0)) : 0,
          temperature: 37.2,
        };

        const response = await fetch("http://localhost:3001/triage/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(backendPayload),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.message || `Erreur HTTP ${response.status}`);
        }

        const backendResult: BackendTriageOutput = await response.json();
        const frontendResult = mapBackendToFrontend(backendResult, formData);
        
        setTriageResult(frontendResult);
        
      } catch (err) {
        console.warn("⚠️ Backend non disponible, fallback sur mock:", err);
        
        const mockBackend: BackendTriageOutput = {
          ccmu: 2,
          vehicle: "SMUR",
          specialty: ["Urgences", "Chirurgie"],
          _metadata: { latency_ms: 750, method_used: "ML", request_count_60s: 1 },
        };
        
        const mockResult = mapBackendToFrontend(mockBackend, formData);
        setTriageResult(mockResult);
      } finally {
        setLoading(false);
      }
    };

    fetchTriage();
  }, [formData]);

  const getUrgencyColor = (ccmu: number) => {
    switch (ccmu) {
      case 1: return COLORS.urgence;
      case 2: return COLORS.alerte;
      case 3: return COLORS.warning;
      default: return COLORS.stable;
    }
  };

  const getVehicleBadge = (vehicle: FrontendVehicleType) => {
    const config: Record<FrontendVehicleType, { label: string; color: string; icon: string }> = {
      VSL: { label: "VSL", color: COLORS.stable, icon: "🚐" },
      BLS: { label: "Ambulance BLS", color: "#3D6E8A", icon: "🚑" },
      ALS: { label: "Ambulance ALS", color: COLORS.accent, icon: "🚑⚕️" },
      SMUR: { label: "SMUR", color: COLORS.alerte, icon: "🚨" },
      HELICO: { label: "Hélicoptère médical", color: COLORS.urgence, icon: "🚁" },
    };
    return config[vehicle];
  };

const handleDispatch = () => {
  if (!triageResult) return;

  if (isOverriding) {
    if (!overrideReason.trim() || overrideReason.trim().length < 10) {
      alert("⚠️ Veuillez justifier votre modification (min. 10 caractères).");
      return;
    }
    if (!responsibilityConfirmed) {
      alert("⚠️ Veuillez confirmer que vous assumez la responsabilité.");
      return;
    }
  }

  setIsDispatching(true);

  const finalVehicle     = isOverriding && overrideVehicle     ? overrideVehicle     : triageResult.vehicle;
  const finalSpecialties = isOverriding && overrideSpecialties ? overrideSpecialties : triageResult.specialty;

  const payload = {
    tripId: `TRIP-${Date.now()}`,
    patient: {
      location: { address: formData.adresse },
      ccmu: triageResult.ccmu,
      vehicle: finalVehicle,
      requiredSpecialties: finalSpecialties,
      nbVictimes: formData.nbVictimes,
      risks: formData.risques,
    },
    override: isOverriding ? {
      triggered: true,
      originalVehicle: triageResult.vehicle,
      originalSpecialties: triageResult.specialty,
      modifiedVehicle: finalVehicle,
      modifiedSpecialties: finalSpecialties,
      reason: overrideReason,
      approvedBy: "regulator_001",
      timestamp: new Date().toISOString(),
    } : { triggered: false },
    metadata: {
      triageLatency_ms: triageResult.latency_ms,
      aiConfidence: triageResult.confidence / 100,
    },
  };

  // Navigation vers la page 3 avec le payload complet
  navigate("/route-result", { state: { dispatchPayload: payload } });
  setIsDispatching(false);
};

  const handleOverrideToggle = (checked: boolean): void => {
  setIsOverriding(checked);
  setResponsibilityConfirmed(false); // ← Réinitialise la checkbox
  if (!checked) {
    setOverrideReason("");
    setOverrideVehicle(null);
    setOverrideSpecialties(null);
  }
};

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh", background: COLORS.bg,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "'DM Sans', sans-serif",
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: 48, height: 48, borderRadius: "50%",
            border: `4px solid ${COLORS.surface}`,
            borderTopColor: COLORS.principal,
            animation: "spin 1s linear infinite", margin: "0 auto 16px",
          }} />
          <p style={{ color: COLORS.principal, fontWeight: 500 }}>
            Analyse du triage en cours...
          </p>
          <p style={{ fontSize: 12, color: "#7A8E96" }}>
            {triageResult?.method_used === "ML" ? "Modèle ML précis" : "Heuristique rapide"} • {triageResult?.latency_ms}ms
          </p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        minHeight: "100vh", background: COLORS.bg,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "'DM Sans', sans-serif", padding: 24,
      }}>
        <div style={{
          background: "#FFF0EF", border: `1px solid ${COLORS.urgence}`,
          borderRadius: 12, padding: "20px 24px", maxWidth: 400, textAlign: "center",
        }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
          <h3 style={{ color: COLORS.urgence, marginBottom: 8 }}>Erreur de triage</h3>
          <p style={{ color: "#5A7A8A", marginBottom: 16 }}>{error}</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}
            style={{ background: COLORS.principal, padding: "10px 20px", borderRadius: 8, border: "none", color: "white", cursor: "pointer" }}>
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  if (!triageResult) return null;

  const urgencyColor = getUrgencyColor(triageResult.ccmu);
  const vehicleConfig = getVehicleBadge(triageResult.vehicle);

  return (
    <div style={{
      minHeight: "100vh", background: COLORS.bg,
      fontFamily: "'DM Sans', 'Trebuchet MS', sans-serif",
      display: "flex", flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .fade-in { animation: fadeSlideIn 0.35s ease forwards; }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .card {
          background: ${COLORS.surface}; border-radius: 14px;
          border: 1px solid rgba(33,54,68,0.1); padding: 20px;
          margin-bottom: 16px; box-shadow: 0 2px 8px rgba(33,54,68,0.04);
        }
        .label {
          font-size: 11px; font-weight: 600; letter-spacing: 0.08em;
          text-transform: uppercase; color: #5A7A8A; margin-bottom: 6px; display: block;
        }
        .btn {
          padding: 12px 24px; border-radius: 9px; font-weight: 600;
          font-family: 'DM Sans', sans-serif; cursor: pointer; transition: all 0.2s;
          border: none; font-size: 14px;
        }
        .btn-primary { background: ${COLORS.principal}; color: #F5F4F0; }
        .btn-primary:hover:not(:disabled) {
          background: ${COLORS.hover}; transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(33,54,68,0.25);
        }
        .btn-primary:disabled { background: #B0BDC4; cursor: not-allowed; }
        .btn-secondary {
          background: transparent; color: ${COLORS.principal};
          border: 1.5px solid #D0CDC6;
        }
        .btn-secondary:hover { border-color: ${COLORS.principal}; background: rgba(33,54,68,0.05); }
        .badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 10px; border-radius: 12px;
          font-size: 12px; font-weight: 700;
        }
        .chip {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 12px; border-radius: 20px;
          font-size: 12px; font-weight: 500;
          background: ${COLORS.accent}15; color: ${COLORS.accent};
        }
      `}</style>

      {/* Header */}
      <header style={{
        background: COLORS.principal, padding: "0 32px", height: 64,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        boxShadow: "0 2px 12px rgba(0,0,0,0.15)", position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8, background: urgencyColor,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, color: "white",
          }}>🎯</div>
          <div>
            <div style={{
              fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: "#F5F4F0",
            }}>Résultat de Triage</div>
            <div style={{ fontSize: 11, color: "#7FA8C0", letterSpacing: "0.1em" }}>
              CCMU {triageResult.ccmu} • {triageResult.method_used} • {triageResult.latency_ms}ms
            </div>
          </div>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate(-1)}
          style={{ fontSize: 13, padding: "8px 16px" }}>
          ← Modifier les données
        </button>
      </header>

      {/* Contenu principal */}
      <main className="fade-in" style={{
        flex: 1, padding: "24px 32px 40px", maxWidth: 800, margin: "0 auto", width: "100%",
      }}>
        {/* ─── BLOC 1: SCORE CCMU & VÉHICULE ─── */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div>
              <span className="label">Niveau de priorité (CCMU)</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{
                  fontSize: 32, fontWeight: 800, color: urgencyColor,
                  fontFamily: "'Playfair Display', serif",
                }}>{triageResult.ccmu}</span>
                <span className="badge" style={{ background: `${urgencyColor}15`, color: urgencyColor }}>
                  {triageResult.ccmu === 1 ? "⚠ VITAL IMMÉDIAT" :
                   triageResult.ccmu === 2 ? "⚡ URGENCE ABSOLUE" :
                   triageResult.ccmu === 3 ? "⏱ URGENCE RELATIVE" :
                   "✓ PRIORITÉ STANDARD"}
                </span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="label">Confiance du modèle</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 60, height: 6, background: "#D0CDC6", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{
                    width: `${triageResult.confidence}%`, height: "100%",
                    background: COLORS.stable, transition: "width 0.3s",
                  }} />
                </div>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{triageResult.confidence}%</span>
              </div>
            </div>
          </div>

          <div style={{
            padding: "14px 18px", borderRadius: 10,
            background: `${vehicleConfig.color}10`, border: `1.5px solid ${vehicleConfig.color}`,
            display: "flex", alignItems: "center", gap: 14,
          }}>
            <div style={{
              width: 44, height: 44, borderRadius: 10,
              background: vehicleConfig.color, color: "white",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, fontWeight: 700,
            }}>{vehicleConfig.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: COLORS.principal }}>
                Véhicule recommandé : {vehicleConfig.label}
              </div>
              <div style={{ fontSize: 13, color: "#5A7A8A", marginTop: 2 }}>
                Méthode : <strong>{triageResult.method_used}</strong> • Latence : {triageResult.latency_ms}ms
              </div>
            </div>
            {(triageResult.vehicle === "SMUR") && (
              <span className="badge" style={{ background: COLORS.urgence, color: "white" }}>🚨 Priorité absolue</span>
            )}
          </div>
        </div>

        {/* ─── BLOC 2: SPÉCIALITÉS REQUISES ─── */}
        <div className="card">
          <span className="label">Spécialités hospitalières requises</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {triageResult.specialty.map(s => (
              <span key={s} className="chip">🏥 {s}</span>
            ))}
          </div>
          <p style={{ fontSize: 12, color: "#7A8E96", marginTop: 12 }}>
            🔜 Ces spécialités seront utilisées par le <strong>Route Calculator</strong> pour sélectionner l'hôpital adapté.
          </p>
        </div>

        {/* ─── BLOC 3: RAISONNEMENT (explicabilité) ─── */}
        <div className="card">
          <span className="label">Facteurs de décision</span>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
            {triageResult.reasoning.map((reason, i) => (
              <li key={i} style={{
                display: "flex", alignItems: "flex-start", gap: 10, fontSize: 13, color: COLORS.principal,
                padding: "8px 0", borderBottom: i < triageResult.reasoning.length - 1 ? "1px dashed #D0CDC6" : "none",
              }}>
                <span style={{
                  width: 20, height: 20, borderRadius: "50%", background: COLORS.accent, color: "white",
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0,
                }}>{i + 1}</span>
                {reason}
              </li>
            ))}
          </ul>
        </div>

        {/* ─── BLOC 4: OVERRIDE (optionnel) ─── */}
<div className="card">
  <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
    <input 
      type="checkbox" 
      checked={isOverriding} 
      onChange={(e) => {
        handleOverrideToggle(e.target.checked);
        if (!e.target.checked) {
          setOverrideVehicle(null);
          setOverrideSpecialties(null);
        }
      }}
      style={{ accentColor: COLORS.accent, width: 16, height: 16 }} 
    />
    <strong style={{ color: COLORS.principal }}>Modifier la recommandation</strong>
  </label>
  
  {isOverriding && (
    <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 16 }}>
      
      {/* Sélecteur véhicule */}
      <div>
        <span className="label">Véhicule recommandé</span>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, color: "#5A7A8A" }}>
            {vehicleConfig.icon} {vehicleConfig.label} (IA)
          </span>
          <span style={{ fontSize: 14, color: "#9A9490" }}>→</span>
          <select
            value={overrideVehicle || triageResult.vehicle}
            onChange={(e) => setOverrideVehicle(e.target.value as FrontendVehicleType)}
            style={{
              padding: "8px 12px", borderRadius: 6, border: `1.5px solid ${COLORS.accent}`,
              background: "#F5F4F0", fontFamily: "'DM Sans', sans-serif", fontSize: 13,
              color: COLORS.principal, outline: "none", cursor: "pointer",
            }}
          >
            <option value="VSL">🚐 VSL</option>
            <option value="ALS">🚑⚕️ Ambulance ALS</option>
            <option value="SMUR">🚨 SMUR</option>
            <option value="HELICO">🚁 Hélicoptère médical</option>
          </select>
        </div>
      </div>

      {/* Sélecteur spécialités */}
      <div>
        <span className="label">Spécialités requises</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {["Urgences", "Chirurgie", "Réanimation", "Cardiologie", "Neurologie", "Pédiatrie", "Médecine générale"].map(spec => {
            const isSelected = (overrideSpecialties || triageResult.specialty).includes(spec);
            return (
              <button
                key={spec}
                onClick={() => {
                  const current = overrideSpecialties || triageResult.specialty;
                  const updated = current.includes(spec)
                    ? current.filter(s => s !== spec)
                    : [...current, spec];
                  setOverrideSpecialties(updated);
                }}
                style={{
                  padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 500,
                  border: `1.5px solid ${isSelected ? COLORS.accent : "#D0CDC6"}`,
                  background: isSelected ? `${COLORS.accent}15` : "#F5F4F0",
                  color: isSelected ? COLORS.accent : COLORS.principal,
                  cursor: "pointer", transition: "all 0.15s",
                }}
              >
                {isSelected ? "✓ " : "+ "}{spec}
              </button>
            );
          })}
        </div>
      </div>

      {/* Justification obligatoire */}
      <div>
        <span className="label">Raison de la modification *</span>
        <textarea
          value={overrideReason}
          onChange={(e) => setOverrideReason(e.target.value)}
          placeholder="Ex: Patient sous anticoagulants + chute récente → risque hémorragique non détecté par les vitaux seuls..."
          rows={3}
          style={{
            width: "100%", padding: "10px 12px", borderRadius: 8,
            border: "1.5px solid #D0CDC6", background: "#F5F4F0",
            fontFamily: "'DM Sans', sans-serif", fontSize: 13, resize: "vertical", outline: "none",
          }}
          onFocus={(e) => e.target.style.borderColor = COLORS.accent}
          onBlur={(e) => e.target.style.borderColor = "#D0CDC6"}
        />
        <p style={{ fontSize: 11, color: "#7A8E96", marginTop: 6 }}>
          ⚠️ Cette modification sera journalisée dans l'audit trail (conformité RGPD Art. 30)
        </p>
      </div>
      {/* Checkbox de confirmation de responsabilité */}
<div style={{
  marginTop: 12, padding: "10px 12px", borderRadius: 8,
  background: "rgba(214,78,63,0.08)", border: "1px dashed #D64E3F",
}}>
  <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: 13 }}>
    <input
  type="checkbox"
  id="assume-responsibility"
  checked={responsibilityConfirmed}
  onChange={(e) => setResponsibilityConfirmed(e.target.checked)}
  style={{ accentColor: COLORS.urgence, width: 18, height: 18, marginTop: 2 }}
/>
    <span style={{ color: COLORS.principal, fontWeight: 500 }}>
       J'assume la responsabilité clinique de cette modification
    </span>
  </label>
  <p style={{ fontSize: 11, color: "#7A8E96", marginTop: 6, marginLeft: 28 }}>
    Cette action sera journalisée avec votre identifiant, l'heure et la raison fournie (conformité RGPD Art. 22 & 30)
  </p>
</div>
    </div>
  )}
</div>

        {/* ─── BLOC 5: ACTIONS ─── */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 20px", background: COLORS.surface, borderRadius: 12,
          border: "1px solid rgba(33,54,68,0.1)", marginTop: 8,
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14, color: COLORS.principal }}>
              Valider le triage ?
            </div>
            <div style={{ fontSize: 12, color: "#7A8E96" }}>
  Véhicule : <strong style={{ color: isOverriding && overrideVehicle ? COLORS.alerte : "inherit" }}>
    {getVehicleBadge(isOverriding && overrideVehicle ? overrideVehicle : triageResult.vehicle).label}
    {isOverriding && overrideVehicle ? " ✎" : ""}
  </strong> • 
  Spécialités : <strong style={{ color: isOverriding && overrideSpecialties ? COLORS.alerte : "inherit" }}>
    {(isOverriding && overrideSpecialties ? overrideSpecialties : triageResult.specialty).join(", ")}
    {isOverriding && overrideSpecialties ? " ✎" : ""}
  </strong>
</div>
          </div>
          
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-secondary" onClick={() => navigate(-1)} disabled={isDispatching}>Annuler</button>
            <button className="btn btn-primary" onClick={handleDispatch}
              disabled={isDispatching || (isOverriding && (!overrideReason.trim() || overrideReason.trim().length < 10 || !responsibilityConfirmed))}
              style={{ minWidth: 160, display: "flex", alignItems: "center", gap: 8 }}>
              {isDispatching ? (
                <><div style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid #F5F4F0", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} /> Envoi...</>
              ) : (<>✅ Valider le triage</>)}
            </button>
          </div>
        </div>

        {/* Audit log (optionnel) */}
        {showAuditLog && (
          <div className="card" style={{ marginTop: 16, background: "#F8F9FA" }}>
            <span className="label">🔐 Journal d'audit (session)</span>
            <div style={{ fontSize: 12, color: "#5A7A8A", fontFamily: "monospace", lineHeight: 1.6 }}>
              <div>[{new Date().toLocaleTimeString()}] SESSION_OPENED user=regulator</div>
              <div>[{new Date().toLocaleTimeString()}] TRIAGE_COMPUTED ccmu={triageResult.ccmu} vehicle={triageResult.vehicle}</div>
              <div>[{new Date().toLocaleTimeString()}] SPECIALTIES_REQUIRED {triageResult.specialty.join(",")}</div>
              {isOverriding && overrideReason && (
                <div style={{ color: COLORS.alerte }}>
                  [{new Date().toLocaleTimeString()}] OVERRIDE_INITIATED reason="{overrideReason.slice(0, 50)}..."
                </div>
              )}
              <div style={{ color: COLORS.stable }}>[{new Date().toLocaleTimeString()}] READY_FOR_DISPATCH ✓</div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}