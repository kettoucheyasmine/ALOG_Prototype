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

// === TYPES ===
type VehicleType = "VSL" | "BLS" | "ALS" | "SMUR" | "HELICO";

interface HospitalOption {
  id: string;
  name: string;
  specialty: string[];
  bedsAvailable: number;
  etaMinutes: number;
  compatibilityScore: number;
  traumaLevel?: "I" | "II" | "III";
  pediatricUnit: boolean;
  cathLabAvailable: boolean;
}

interface TriageResult {
  ccmuScore: 1 | 2 | 3 | 4 | 5;
  confidence: number;
  recommendedVehicle: VehicleType;
  estimatedArrivalPatient: number;
  hospitals: HospitalOption[];
  reasoning: string[];
  timestamp: string;
}

interface IntakeFormData {
  adresse: string;
  typeLieu: string;
  nbVictimes: number;
  motif: string;
  conscience: string;
  respiration: string;
  saignement: string;
  ageGroupe: string;
  evolution: string;
  notes?: string;
}

// === MOCK DATA (standalone - pas de backend requis) ===
const MOCK_TRIAGE_RESULT: TriageResult = {
  ccmuScore: 2,
  confidence: 94,
  recommendedVehicle: "ALS",
  estimatedArrivalPatient: 8,
  hospitals: [
    {
      id: "h1",
      name: "CHU Mustapha Pacha",
      specialty: ["Cardiologie", "Réanimation", "Neurologie", "Urgences"],
      bedsAvailable: 3,
      etaMinutes: 12,
      compatibilityScore: 96,
      traumaLevel: "I",
      pediatricUnit: true,
      cathLabAvailable: true,
    },
    {
      id: "h2",
      name: "Hôpital Beni Messous",
      specialty: ["Chirurgie", "Urgences", "Orthopédie"],
      bedsAvailable: 5,
      etaMinutes: 15,
      compatibilityScore: 88,
      traumaLevel: "II",
      pediatricUnit: false,
      cathLabAvailable: false,
    },
    {
      id: "h3",
      name: "Clinique El-Biar",
      specialty: ["Médecine interne", "Urgences"],
      bedsAvailable: 2,
      etaMinutes: 9,
      compatibilityScore: 72,
      pediatricUnit: true,
      cathLabAvailable: false,
    },
  ],
  reasoning: [
    "Motif : Douleur thoracique + respiration difficile → suspicion syndrome coronarien",
    "Conscience : Alerte, patient coopératif",
    "Âge : Adulte (13-74 ans) avec facteurs de risque probables",
    "Évolution : Stable mais nécessite monitoring continu ECG/SpO2",
  ],
  timestamp: new Date().toISOString(),
};

const MOCK_INTAKE_FORM: IntakeFormData = {
  adresse: "12 rue Didouche Mourad, Alger",
  typeLieu: "Domicile",
  nbVictimes: 1,
  motif: "Douleur thoracique",
  conscience: "alerte",
  respiration: "rapide",
  saignement: "non",
  ageGroupe: "adulte",
  evolution: "stable",
  notes: "Patient sous anticoagulants, antécédents cardiaques",
};

// === COMPOSANT PRINCIPAL ===
export default function TriageResultPage() {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Utilisation des données passées via state OU fallback sur les mocks
  const triageData = location.state?.triageResult as TriageResult | null;
  const intakeForm = location.state?.intakeForm as IntakeFormData | null;
  
  const triageResult: TriageResult = triageData || MOCK_TRIAGE_RESULT;
  const formData: IntakeFormData = intakeForm || MOCK_INTAKE_FORM;
  
  const [selectedHospital, setSelectedHospital] = useState<string>(
    triageResult.hospitals[0]?.id || ""
  );
  const [overrideReason, setOverrideReason] = useState("");
  const [isOverriding, setIsOverriding] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [loading, setLoading] = useState(true);

  // Simulation de chargement (pour effet visuel)
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  // Helpers d'affichage
  const getUrgencyColor = (ccmu: number) => {
    switch (ccmu) {
      case 1: return COLORS.urgence;
      case 2: return COLORS.alerte;
      case 3: return COLORS.warning;
      default: return COLORS.stable;
    }
  };

  const getVehicleBadge = (vehicle: VehicleType) => {
    const config: Record<VehicleType, { label: string; color: string; icon: string }> = {
      VSL: { label: "VSL", color: COLORS.stable, icon: "🚐" },
      BLS: { label: "Ambulance BLS", color: "#3D6E8A", icon: "🚑" },
      ALS: { label: "Ambulance ALS", color: COLORS.accent, icon: "🚑⚕️" },
      SMUR: { label: "SMUR", color: COLORS.alerte, icon: "🚨" },
      HELICO: { label: "Hélicoptère médical", color: COLORS.urgence, icon: "🚁" },
    };
    return config[vehicle];
  };

  // Simulation de dispatch (mock - pas de backend)
  const handleDispatch = () => {
    setIsDispatching(true);
    
    // Simulation d'appel API
    setTimeout(() => {
      const payload = {
        intakeForm: formData,
        triageResult,
        selectedHospital: triageResult.hospitals.find(h => h.id === selectedHospital),
        override: isOverriding ? { reason: overrideReason, by: "regulator" } : null,
        dispatchedAt: new Date().toISOString(),
      };
      
      console.log("🚑 DISPATCH SIMULÉ :", payload);
      alert(`✅ Mission dispatchée avec succès !\n\n` +
        `Véhicule : ${getVehicleBadge(triageResult.recommendedVehicle).label}\n` +
        `Hôpital : ${payload.selectedHospital?.name}\n` +
        `ETA patient : ${triageResult.estimatedArrivalPatient} min\n\n` +
        `(Voir console pour le payload complet)`);
      
      // Redirection mockée vers un dashboard
      // navigate("/dashboard", { state: payload });
      
      setIsDispatching(false);
    }, 1200);
  };

  const handleOverrideToggle = (checked: boolean) => {
    setIsOverriding(checked);
    if (!checked) setOverrideReason("");
  };

  const urgencyColor = getUrgencyColor(triageResult.ccmuScore);
  const vehicleConfig = getVehicleBadge(triageResult.recommendedVehicle);

  // === RENDU LOADING ===
  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        background: COLORS.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'DM Sans', sans-serif",
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: 48, height: 48, borderRadius: "50%",
            border: `4px solid ${COLORS.surface}`,
            borderTopColor: COLORS.principal,
            animation: "spin 1s linear infinite",
            margin: "0 auto 16px",
          }} />
          <p style={{ color: COLORS.principal, fontWeight: 500 }}>
            Analyse du triage en cours...
          </p>
          <p style={{ fontSize: 12, color: "#7A8E96" }}>
            Prédiction CCMU • Matching hôpital • Calcul ETA
          </p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // === RENDU PRINCIPAL ===
  return (
    <div style={{
      minHeight: "100vh",
      background: COLORS.bg,
      fontFamily: "'DM Sans', 'Trebuchet MS', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      {/* Styles partagés */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .fade-in { animation: fadeSlideIn 0.35s ease forwards; }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .card {
          background: ${COLORS.surface};
          border-radius: 14px;
          border: 1px solid rgba(33,54,68,0.1);
          padding: 20px;
          margin-bottom: 16px;
          box-shadow: 0 2px 8px rgba(33,54,68,0.04);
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
        .btn-primary {
          background: ${COLORS.principal}; color: #F5F4F0;
        }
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
        .table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .table th {
          text-align: left; padding: 10px 12px;
          background: rgba(33,54,68,0.05); color: #5A7A8A;
          font-weight: 600; font-size: 11px; text-transform: uppercase;
          letter-spacing: 0.05em; border-bottom: 1px solid #D0CDC6;
        }
        .table td {
          padding: 12px; border-bottom: 1px solid rgba(33,54,68,0.08);
          color: ${COLORS.principal};
        }
        .table tr:hover { background: rgba(61,110,138,0.05); }
        .table tr.selected { background: rgba(61,110,138,0.12); border-left: 3px solid ${COLORS.accent}; }
        .radio-cell { width: 32px; text-align: center; }
        .compatibility-bar {
          height: 6px; background: #D0CDC6; border-radius: 3px;
          overflow: hidden; display: inline-block; width: 80px;
        }
        .compatibility-fill {
          height: 100%; background: ${COLORS.stable}; border-radius: 3px;
          transition: width 0.3s ease;
        }
      `}</style>

      {/* Header */}
      <header style={{
        background: COLORS.principal,
        padding: "0 32px",
        height: 64,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: urgencyColor,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, color: "white",
          }}>🎯</div>
          <div>
            <div style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 18, fontWeight: 700, color: "#F5F4F0",
            }}>Résultat de Triage</div>
            <div style={{ fontSize: 11, color: "#7FA8C0", letterSpacing: "0.1em" }}>
              CCMU {triageResult.ccmuScore} • Confiance {triageResult.confidence}%
            </div>
          </div>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => navigate(-1)}
          style={{ fontSize: 13, padding: "8px 16px" }}
        >
          ← Modifier les données
        </button>
      </header>

      {/* Contenu principal */}
      <main className="fade-in" style={{
        flex: 1, padding: "24px 32px 40px",
        maxWidth: 1100, margin: "0 auto", width: "100%",
      }}>
        {/* ─── BLOC 1: SCORE CCMU & VÉHICULE RECOMMANDÉ ─── */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
            <div>
              <span className="label">Niveau de priorité (CCMU)</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{
                  fontSize: 32, fontWeight: 800, color: urgencyColor,
                  fontFamily: "'Playfair Display', serif",
                }}>
                  {triageResult.ccmuScore}
                </span>
                <span className="badge" style={{ background: `${urgencyColor}15`, color: urgencyColor }}>
                  {triageResult.ccmuScore === 1 ? "⚠ VITAL IMMÉDIAT" :
                   triageResult.ccmuScore === 2 ? "⚡ URGENCE ABSOLUE" :
                   triageResult.ccmuScore === 3 ? "⏱ URGENCE RELATIVE" :
                   "✓ PRIORITÉ STANDARD"}
                </span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="label">Confiance du modèle</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 60, height: 6, background: "#D0CDC6",
                  borderRadius: 3, overflow: "hidden",
                }}>
                  <div style={{
                    width: `${triageResult.confidence}%`,
                    height: "100%", background: COLORS.stable,
                    transition: "width 0.3s",
                  }} />
                </div>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{triageResult.confidence}%</span>
              </div>
            </div>
          </div>

          <div style={{
            padding: "14px 18px", borderRadius: 10,
            background: `${vehicleConfig.color}10`,
            border: `1.5px solid ${vehicleConfig.color}`,
            display: "flex", alignItems: "center", gap: 14,
          }}>
            <div style={{
              width: 44, height: 44, borderRadius: 10,
              background: vehicleConfig.color, color: "white",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, fontWeight: 700,
            }}>
              {vehicleConfig.icon}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: COLORS.principal }}>
                Véhicule recommandé : {vehicleConfig.label}
              </div>
              <div style={{ fontSize: 13, color: "#5A7A8A", marginTop: 2 }}>
                ETA estimé à la victime : <strong style={{ color: COLORS.principal }}>{triageResult.estimatedArrivalPatient} min</strong>
                {triageResult.estimatedArrivalPatient <= 8 && (
                  <span className="badge" style={{ marginLeft: 8, background: COLORS.stable, color: "white" }}>
                    ⚡ Optimal
                  </span>
                )}
              </div>
            </div>
            {(triageResult.recommendedVehicle === "SMUR" || triageResult.recommendedVehicle === "HELICO") && (
              <span className="badge" style={{ background: COLORS.urgence, color: "white" }}>
                🚨 Priorité absolue
              </span>
            )}
          </div>
        </div>

        {/* ─── BLOC 2: RAISONNEMENT DU MODÈLE ─── */}
        <div className="card">
          <span className="label">Facteurs de décision</span>
          <ul style={{ 
            listStyle: "none", margin: 0, padding: 0,
            display: "flex", flexDirection: "column", gap: 8,
          }}>
            {triageResult.reasoning.map((reason, i) => (
              <li key={i} style={{
                display: "flex", alignItems: "flex-start", gap: 10,
                fontSize: 13, color: COLORS.principal,
                padding: "8px 0", borderBottom: i < triageResult.reasoning.length - 1 ? "1px dashed #D0CDC6" : "none",
              }}>
                <span style={{
                  width: 20, height: 20, borderRadius: "50%",
                  background: COLORS.accent, color: "white",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 11, fontWeight: 700, flexShrink: 0,
                }}>{i + 1}</span>
                {reason}
              </li>
            ))}
          </ul>
        </div>

        {/* ─── BLOC 3: SÉLECTION HÔPITAL (DataTable) ─── */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <span className="label">Hôpitaux adaptés (classés par compatibilité)</span>
            <button
              className="btn btn-secondary"
              onClick={() => setShowAuditLog(!showAuditLog)}
              style={{ fontSize: 12, padding: "6px 12px" }}
            >
              {showAuditLog ? "◀ Masquer l'audit" : "🔍 Voir l'audit"}
            </button>
          </div>

          {/* Tableau des hôpitaux */}
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th className="radio-cell"></th>
                  <th>Hôpital</th>
                  <th>Spécialités</th>
                  <th>Lits urgences</th>
                  <th>ETA patient</th>
                  <th>Compatibilité</th>
                  <th>Capacités</th>
                </tr>
              </thead>
              <tbody>
                {triageResult.hospitals.map(h => {
                  const isSelected = selectedHospital === h.id;
                  return (
                    <tr 
                      key={h.id} 
                      className={isSelected ? "selected" : ""}
                      onClick={() => setSelectedHospital(h.id)}
                      style={{ cursor: "pointer" }}
                    >
                      <td className="radio-cell">
                        <input
                          type="radio"
                          name="hospital"
                          checked={isSelected}
                          onChange={() => setSelectedHospital(h.id)}
                          onClick={(e) => e.stopPropagation()}
                          style={{ accentColor: COLORS.accent, width: 16, height: 16 }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{h.name}</div>
                        {h.traumaLevel && (
                          <span className="badge" style={{ 
                            fontSize: 10, padding: "2px 8px", 
                            background: "#E7E5DF", color: "#5A7A8A", marginTop: 4 
                          }}>
                            Trauma Level {h.traumaLevel}
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {h.specialty.slice(0, 2).map(s => (
                            <span key={s} style={{
                              fontSize: 11, padding: "2px 8px",
                              background: `${COLORS.accent}15`, color: COLORS.accent,
                              borderRadius: 10, fontWeight: 500,
                            }}>{s}</span>
                          ))}
                          {h.specialty.length > 2 && (
                            <span style={{ fontSize: 11, color: "#7A8E96" }}>+{h.specialty.length - 2}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span style={{
                          fontWeight: 700,
                          color: h.bedsAvailable === 0 ? COLORS.urgence :
                                 h.bedsAvailable <= 2 ? COLORS.alerte : COLORS.stable,
                        }}>
                          {h.bedsAvailable === 0 ? "Aucun" : h.bedsAvailable}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{h.etaMinutes} min</span>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div className="compatibility-bar">
                            <div 
                              className="compatibility-fill"
                              style={{ 
                                width: `${h.compatibilityScore}%`,
                                background: h.compatibilityScore >= 90 ? COLORS.stable :
                                           h.compatibilityScore >= 75 ? COLORS.alerte : COLORS.urgence,
                              }}
                            />
                          </div>
                          <span style={{ fontWeight: 600, fontSize: 12 }}>{h.compatibilityScore}%</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, fontSize: 14 }}>
                          {h.cathLabAvailable && <span title="Cathlab">❤️</span>}
                          {h.pediatricUnit && <span title="Pédiatrie">🧒</span>}
                          {h.traumaLevel === "I" && <span title="Trauma Center">🏥</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Zone d'override */}
          <div style={{
            marginTop: 16, padding: "12px 14px", borderRadius: 10,
            background: "rgba(230,240,250,0.6)", border: "1px dashed #3D6E8A",
          }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
              <input
                type="checkbox"
                checked={isOverriding}
                onChange={(e) => handleOverrideToggle(e.target.checked)}
                style={{ accentColor: COLORS.accent, width: 16, height: 16 }}
              />
              <strong style={{ color: COLORS.principal }}>Modifier la recommandation</strong>
            </label>
            
            {isOverriding && (
              <div style={{ marginTop: 10 }}>
                <span className="label">Raison de l'override (obligatoire pour audit)</span>
                <textarea
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Ex: Connaissance terrain : hôpital X en saturation malgré les données API..."
                  rows={3}
                  style={{
                    width: "100%", padding: "10px 12px", borderRadius: 8,
                    border: "1.5px solid #D0CDC6", background: "#F5F4F0",
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    resize: "vertical", outline: "none",
                  }}
                  onFocus={(e) => e.target.style.borderColor = COLORS.accent}
                  onBlur={(e) => e.target.style.borderColor = "#D0CDC6"}
                />
                <p style={{ fontSize: 11, color: "#7A8E96", marginTop: 6 }}>
                  ⚠️ Toute modification sera journalisée dans l'audit trail (conformité RGPD Art. 30)
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ─── BLOC 4: ACTIONS FINALES ─── */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 20px", background: COLORS.surface,
          borderRadius: 12, border: "1px solid rgba(33,54,68,0.1)",
          marginTop: 8,
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14, color: COLORS.principal }}>
              Prêt à dispatcher ?
            </div>
            <div style={{ fontSize: 12, color: "#7A8E96" }}>
              Véhicule : <strong>{vehicleConfig.label}</strong> • 
              Hôpital : <strong>{triageResult.hospitals.find(h => h.id === selectedHospital)?.name || "—"}</strong>
            </div>
          </div>
          
          <div style={{ display: "flex", gap: 10 }}>
            <button
              className="btn btn-secondary"
              onClick={() => navigate(-1)}
              disabled={isDispatching}
            >
              Annuler
            </button>
            <button
              className="btn btn-primary"
              onClick={handleDispatch}
              disabled={isDispatching || !selectedHospital || (isOverriding && !overrideReason.trim())}
              style={{ minWidth: 160, display: "flex", alignItems: "center", gap: 8 }}
            >
              {isDispatching ? (
                <>
                  <div style={{
                    width: 16, height: 16, borderRadius: "50%",
                    border: "2px solid #F5F4F0", borderTopColor: "transparent",
                    animation: "spin 0.8s linear infinite",
                  }} />
                  Envoi en cours...
                </>
              ) : (
                <>🚑 Valider & Dispatch</>
              )}
            </button>
          </div>
        </div>

        {/* Audit log (optionnel) */}
        {showAuditLog && (
          <div className="card" style={{ marginTop: 16, background: "#F8F9FA" }}>
            <span className="label">🔐 Journal d'audit (session mock)</span>
            <div style={{ fontSize: 12, color: "#5A7A8A", fontFamily: "monospace", lineHeight: 1.6 }}>
              <div>[{new Date().toLocaleTimeString()}] SESSION_OPENED user=regulator_mock</div>
              <div>[{new Date().toLocaleTimeString()}] TRIAGE_COMPUTED ccmu={triageResult.ccmuScore} vehicle={triageResult.recommendedVehicle}</div>
              <div>[{new Date().toLocaleTimeString()}] HOSPITALS_FETCHED count={triageResult.hospitals.length}</div>
              {isOverriding && overrideReason && (
                <div style={{ color: COLORS.alerte }}>
                  [{new Date().toLocaleTimeString()}] OVERRIDE_INITIATED reason="{overrideReason.slice(0, 50)}..."
                </div>
              )}
              <div style={{ color: COLORS.stable }}>
                [{new Date().toLocaleTimeString()}] READY_FOR_DISPATCH ✓
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}