import { useState, useEffect, type ChangeEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";

const COLORS = {
  principal: "#213644",
  hover: "#2E4F63",
  accent: "#3D6E8A",
  bg: "#E7E5DF",
  surface: "#F5F4F0",
  urgence: "#D64E3F",
  alerte: "#E8913A",
  stable: "#4A9B6F",
};

const MOTIFS = [
  { group: "Cardiovasculaire", items: ["Douleur thoracique", "Palpitations", "Arrêt cardiaque suspecté"] },
  { group: "Respiratoire", items: ["Difficultés respiratoires", "Étouffement / Corps étranger", "Asthme sévère"] },
  { group: "Neurologique", items: ["Perte de connaissance", "Convulsions", "AVC suspecté", "Confusion / Désorientation"] },
  { group: "Traumatisme", items: ["Chute", "Accident de la route", "Blessure par arme", "Trauma crânien"] },
  { group: "Autre", items: ["Accouchement imminent", "Intoxication / Overdose", "Allergie sévère", "Autre motif"] },
];

const RISQUES = [
  { id: "feu", label: "Feu / Fumée", icon: "🔥" },
  { id: "gaz", label: "Fuite de gaz", icon: "💨" },
  { id: "violence", label: "Violence / Insécurité", icon: "⚠️" },
  { id: "chimique", label: "Produits chimiques", icon: "☣️" },
  { id: "eau", label: "Noyade / Eau", icon: "🌊" },
  { id: "electricite", label: "Électricité", icon: "⚡" },
];

const steps = ["Localisation & Accès", "Interrogatoire Clinique", "Confirmation"];

interface IntakeForm {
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
  notes: string;
}

type ConscienceOption = { val: string; label: string; sub: string; color: string };
type RespirationOption = { val: string; label: string; sub: string };
type SaignementOption = { val: string; label: string };
type AgeOption = { val: string; label: string; sub: string };
type EvolutionOption = { val: string; label: string; color: string };

export default function PatientIntakePage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<IntakeForm>({
    adresse: "",
    typeLieu: "",
    acces: "",
    nbVictimes: 1,
    risques: [],
    motif: "",
    conscience: "",
    respiration: "",
    douleurLoc: "",
    douleurIntensity: 5,
    douleurEval: true,
    saignement: "",
    ageGroupe: "",
    evolution: "",
    notes: "",
  });
  const [animating, setAnimating] = useState(false);
  const navigate = useNavigate();


  const set = (key: keyof IntakeForm, value: IntakeForm[keyof IntakeForm]) => 
    setForm((f) => ({ ...f, [key]: value }));

  const toggleRisque = (id: string) => {
    set("risques", form.risques.includes(id)
      ? form.risques.filter((r) => r !== id)
      : [...form.risques, id]);
  };

  const step1Valid = form.adresse.trim() && form.typeLieu && form.nbVictimes >= 1;
  const step2Valid = form.motif && form.conscience && form.respiration && form.ageGroupe && form.evolution;
  const canProceed = currentStep === 0 ? step1Valid : currentStep === 1 ? step2Valid : true;

  const goTo = (next: number) => {
    if (!canProceed && next > currentStep) return;
    setAnimating(true);
    setTimeout(() => {
      setCurrentStep(next);
      setAnimating(false);
    }, 280);
  };

  const handleSubmit = () => {
     navigate("/triage-result", { 
    state: { 
      intakeForm: form,
      // triageResult sera fallback sur MOCK_TRIAGE_RESULT si non fourni
    } 
  });
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: COLORS.bg,
      fontFamily: "'DM Sans', 'Trebuchet MS', sans-serif",
      display: "flex",
      flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .fade-in { animation: fadeSlideIn 0.35s ease forwards; }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .fade-out { animation: fadeSlideOut 0.28s ease forwards; }
        @keyframes fadeSlideOut {
          from { opacity: 1; transform: translateY(0); }
          to { opacity: 0; transform: translateY(-10px); }
        }

        .radio-card {
          display: flex; align-items: center; gap: 10px;
          padding: 11px 16px; border-radius: 8px;
          border: 1.5px solid #D0CDC6; background: #F5F4F0;
          cursor: pointer; transition: all 0.18s ease;
          font-size: 14px; color: #213644; font-weight: 500;
        }
        .radio-card:hover { border-color: #3D6E8A; background: #EAF1F6; }
        .radio-card.selected { border-color: #213644; background: #213644; color: #F5F4F0; }
        .radio-card.selected .radio-dot { background: #E7E5DF; }
        .radio-dot {
          width: 14px; height: 14px; border-radius: 50%;
          border: 2px solid currentColor; flex-shrink: 0;
          transition: background 0.15s;
        }

        .risque-chip {
          display: flex; align-items: center; gap: 7px;
          padding: 8px 14px; border-radius: 20px;
          border: 1.5px solid #D0CDC6; background: #F5F4F0;
          cursor: pointer; transition: all 0.18s ease;
          font-size: 13px; font-weight: 500; color: #213644;
        }
        .risque-chip:hover { border-color: #E8913A; }
        .risque-chip.active { background: #FFF3E8; border-color: #E8913A; color: #C47030; }

        .form-input {
          width: 100%; padding: 11px 14px; border-radius: 8px;
          border: 1.5px solid #D0CDC6; background: #F5F4F0;
          font-family: 'DM Sans', sans-serif; font-size: 14px;
          color: #213644; transition: border-color 0.18s;
          outline: none;
        }
        .form-input:focus { border-color: #3D6E8A; background: #fff; }

        .label { font-size: 12px; font-weight: 600; letter-spacing: 0.08em;
          text-transform: uppercase; color: #5A7A8A; margin-bottom: 8px; display: block; }

        .section-card {
          background: #F5F4F0; border-radius: 14px;
          border: 1px solid rgba(33,54,68,0.1);
          padding: 24px; margin-bottom: 16px;
          box-shadow: 0 2px 8px rgba(33,54,68,0.04);
        }
        .section-title {
          font-size: 13px; font-weight: 600; letter-spacing: 0.1em;
          text-transform: uppercase; color: #3D6E8A;
          margin-bottom: 18px; display: flex; align-items: center; gap: 8px;
        }

        .stepper-btn {
          width: 32px; height: 32px; border-radius: 6px;
          border: 1.5px solid #D0CDC6; background: #F5F4F0;
          cursor: pointer; font-size: 16px; font-weight: 600;
          color: #213644; display: flex; align-items: center; justify-content: center;
          transition: all 0.15s;
        }
        .stepper-btn:hover { border-color: #213644; background: #213644; color: white; }

        .motif-select {
          width: 100%; padding: 11px 14px; border-radius: 8px;
          border: 1.5px solid #D0CDC6; background: #F5F4F0;
          font-family: 'DM Sans', sans-serif; font-size: 14px;
          color: #213644; cursor: pointer; outline: none;
          transition: border-color 0.18s; appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23213644' stroke-width='1.5' fill='none'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 14px center;
        }
        .motif-select:focus { border-color: #3D6E8A; }

        .btn-primary {
          padding: 13px 32px; background: #213644; color: #F5F4F0;
          border: none; border-radius: 9px; font-family: 'DM Sans', sans-serif;
          font-size: 15px; font-weight: 600; cursor: pointer;
          transition: all 0.2s; letter-spacing: 0.02em;
        }
        .btn-primary:hover:not(:disabled) { background: #2E4F63; transform: translateY(-1px); box-shadow: 0 4px 16px rgba(33,54,68,0.25); }
        .btn-primary:disabled { background: #B0BDC4; cursor: not-allowed; }
        .btn-secondary {
          padding: 13px 24px; background: transparent; color: #213644;
          border: 1.5px solid #D0CDC6; border-radius: 9px;
          font-family: 'DM Sans', sans-serif; font-size: 15px;
          font-weight: 500; cursor: pointer; transition: all 0.18s;
        }
        .btn-secondary:hover { border-color: #213644; background: rgba(33,54,68,0.05); }

        .slider-track { -webkit-appearance: none; width: 100%; height: 5px;
          border-radius: 3px; outline: none; cursor: pointer;
          background: linear-gradient(to right, #D64E3F 0%, #E8913A 50%, #4A9B6F 100%); }
        .slider-track::-webkit-slider-thumb { -webkit-appearance: none;
          width: 20px; height: 20px; border-radius: 50%;
          background: #213644; cursor: pointer;
          box-shadow: 0 2px 6px rgba(33,54,68,0.3); }

        .progress-step { display: flex; align-items: center; gap: 8px; }
        .step-circle {
          width: 28px; height: 28px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 12px; font-weight: 700; transition: all 0.3s;
        }
        .step-line { flex: 1; height: 2px; border-radius: 1px; transition: background 0.3s; }

        .summary-row { display: flex; justify-content: space-between;
          padding: 10px 0; border-bottom: 1px solid rgba(33,54,68,0.08);
          font-size: 14px; }
        .summary-row:last-child { border-bottom: none; }
        .summary-key { color: #5A7A8A; font-weight: 500; }
        .summary-val { color: #213644; font-weight: 600; text-align: right; max-width: 60%; }

        .urgence-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 700;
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
            background: COLORS.urgence,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18,
          }}>🚑</div>
          <div>
            <div style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 18, fontWeight: 700, color: "#F5F4F0", letterSpacing: 0.5,
            }}>EmergencyRoute</div>
            <div style={{ fontSize: 11, color: "#7FA8C0", letterSpacing: "0.1em", textTransform: "uppercase" }}>
              Régulation SAMU
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%", background: "#4A9B6F",
            boxShadow: "0 0 0 3px rgba(74,155,111,0.3)",
            animation: "pulse 2s infinite",
          }} />
          <span style={{ color: "#7FA8C0", fontSize: 12, fontWeight: 500 }}>Système actif</span>
        </div>
      </header>

      {/* Progress Bar */}
      <div style={{
        background: COLORS.surface,
        borderBottom: "1px solid rgba(33,54,68,0.1)",
        padding: "16px 32px",
      }}>
        <div style={{ maxWidth: 720, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            {steps.map((s, i) => (
              <div key={i} className="progress-step" style={{ flex: i < steps.length - 1 ? 1 : "none" }}>
                <div className="step-circle" style={{
                  background: i < currentStep ? COLORS.stable : i === currentStep ? COLORS.principal : "transparent",
                  border: i > currentStep ? `2px solid #C8C4BC` : "none",
                  color: i < currentStep ? "white" : i === currentStep ? "white" : "#9A9490",
                }}>
                  {i < currentStep ? "✓" : i + 1}
                </div>
                <span style={{
                  fontSize: 12, fontWeight: 600,
                  color: i === currentStep ? COLORS.principal : "#9A9490",
                  whiteSpace: "nowrap", marginLeft: 8, marginRight: 8,
                }}>{s}</span>
                {i < steps.length - 1 && (
                  <div className="step-line" style={{
                    background: i < currentStep ? COLORS.stable : "#D0CDC6",
                  }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main content */}
      <main style={{ flex: 1, padding: "28px 32px 40px", maxWidth: 760, margin: "0 auto", width: "100%" }}>
        <div className={animating ? "fade-out" : "fade-in"}>

          {/* ─── STEP 1: LOCALISATION ─── */}
          {currentStep === 0 && (
            <>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: 26, fontWeight: 700, color: COLORS.principal, marginBottom: 4,
                }}>Localisation Et Accès</h1>
                <p style={{ fontSize: 14, color: "#7A8E96" }}>
                  Renseignez l'adresse exacte et les conditions d'accès pour les intervenants.
                </p>
              </div>

              <div className="section-card">
                <div className="section-title">
                  <span>📍</span> Adresse de l'incident
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div>
                    <label className="label">Adresse complète *</label>
                    <input
                      className="form-input"
                      placeholder="Ex: 12 rue Didouche Mourad, Alger"
                      value={form.adresse}
                      onChange={(e: ChangeEvent<HTMLInputElement>) => set("adresse", e.target.value)}
                    />
                    <div style={{ fontSize: 11, color: "#9A9490", marginTop: 5 }}>
                      Saisie manuelle — intégration GPS/autocomplete en production
                    </div>
                  </div>
                  <div>
                    <label className="label">Type de lieu *</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {["Domicile", "Voie publique", "Entreprise", "École / ERP", "Autre"].map(t => (
                        <div
                          key={t}
                          className={`radio-card ${form.typeLieu === t ? "selected" : ""}`}
                          onClick={() => set("typeLieu", t)}
                        >
                          <div className="radio-dot" />
                          {t}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="section-card">
                <div className="section-title"><span>🔑</span> Conditions d'accès</div>
                <div>
                  <label className="label">Précisions accès (étage, digicode, obstacle…)</label>
                  <input
                    className="form-input"
                    placeholder="Ex: 3ème étage, code 4521, pas d'ascenseur"
                    value={form.acces}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => set("acces", e.target.value)}
                  />
                </div>
              </div>

              <div className="section-card">
                <div className="section-title"><span>👥</span> Victimes &amp; Risques</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <div>
                    <label className="label">Nombre de victimes *</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <button className="stepper-btn" onClick={() => set("nbVictimes", Math.max(1, form.nbVictimes - 1))}>−</button>
                      <div style={{
                        minWidth: 56, textAlign: "center",
                        fontSize: 22, fontWeight: 700, color: COLORS.principal,
                        fontFamily: "'Playfair Display', serif",
                      }}>{form.nbVictimes >= 10 ? "10+" : form.nbVictimes}</div>
                      <button className="stepper-btn" onClick={() => set("nbVictimes", Math.min(10, form.nbVictimes + 1))}>+</button>
                      {form.nbVictimes >= 5 && (
                        <span className="urgence-badge" style={{ background: "#FFF0EF", color: COLORS.urgence }}>
                          ⚠ Situation multi-victimes
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="label">Risques environnementaux</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {RISQUES.map(r => (
                        <div
                          key={r.id}
                          className={`risque-chip ${form.risques.includes(r.id) ? "active" : ""}`}
                          onClick={() => toggleRisque(r.id)}
                        >
                          {r.icon} {r.label}
                        </div>
                      ))}
                    </div>
                    {form.risques.length > 0 && (
                      <div style={{
                        marginTop: 10, padding: "8px 12px", borderRadius: 8,
                        background: "#FFF3E8", border: "1px solid #E8913A",
                        fontSize: 12, color: "#C47030", fontWeight: 500,
                      }}>
                        ⚠ Risques identifiés — intervention sécurisée requise
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ─── STEP 2: INTERROGATOIRE CLINIQUE ─── */}
          {currentStep === 1 && (
            <>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: 26, fontWeight: 700, color: COLORS.principal, marginBottom: 4,
                }}>Interrogatoire Clinique</h1>
                <p style={{ fontSize: 14, color: "#7A8E96" }}>
                  Questions guidées par protocole MPDS — posez-les telles quelles à l'appelant.
                </p>
              </div>

              <div className="section-card">
                <div className="section-title"><span>🩺</span> Motif &amp; Conscience</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div>
                    <label className="label">Motif principal *</label>
                    <select
                      className="motif-select"
                      value={form.motif}
                      onChange={(e: ChangeEvent<HTMLSelectElement>) => set("motif", e.target.value)}
                    >
                      <option value="">— Sélectionner le motif d'appel —</option>
                      {MOTIFS.map(g => (
                        <optgroup key={g.group} label={g.group}>
                          {g.items.map(item => (
                            <option key={item} value={item}>{item}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Niveau de conscience *</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {( [
                        { val: "alerte", label: "Alerte", sub: "Répond normalement", color: COLORS.stable },
                        { val: "confus", label: "Confus", sub: "Répond mais désorienté", color: COLORS.alerte },
                        { val: "inconscient", label: "Ne répond pas", sub: "Aucune réaction", color: COLORS.urgence },
                      ] as ConscienceOption[] ).map(o => (
                        <div
                          key={o.val}
                          onClick={() => set("conscience", o.val)}
                          style={{
                            flex: 1, minWidth: 120, padding: "12px 14px",
                            borderRadius: 10, cursor: "pointer", transition: "all 0.18s",
                            border: form.conscience === o.val ? `2px solid ${o.color}` : "1.5px solid #D0CDC6",
                            background: form.conscience === o.val ? `${o.color}15` : "#F5F4F0",
                          }}
                        >
                          <div style={{
                            width: 10, height: 10, borderRadius: "50%",
                            background: o.color, marginBottom: 6,
                          }} />
                          <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.principal }}>{o.label}</div>
                          <div style={{ fontSize: 11, color: "#8A9EA6", marginTop: 2 }}>{o.sub}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="section-card">
                <div className="section-title"><span>🫁</span> Respiration &amp; Douleur</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div>
                    <label className="label">Respiration perçue *</label>
                    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                      {( [
                        { val: "normale", label: "Normale", sub: "Respire sans effort visible" },
                        { val: "rapide", label: "Rapide et superficielle", sub: "Semble haletant(e)" },
                        { val: "lente", label: "Lente et rare", sub: "Respiration très espacée" },
                        { val: "absente", label: "Absente", sub: "Aucune respiration détectable" },
                      ] as RespirationOption[] ).map(o => (
                        <div
                          key={o.val}
                          className={`radio-card ${form.respiration === o.val ? "selected" : ""}`}
                          onClick={() => set("respiration", o.val)}
                          style={{ justifyContent: "flex-start" }}
                        >
                          <div className="radio-dot" />
                          <div>
                            <span style={{ fontWeight: 600 }}>{o.label}</span>
                            <span style={{
                              fontSize: 12, marginLeft: 8,
                              opacity: form.respiration === o.val ? 0.7 : 0.5,
                            }}>— {o.sub}</span>
                          </div>
                          {o.val === "absente" && form.respiration === "absente" && (
                            <span className="urgence-badge" style={{
                              marginLeft: "auto",
                              background: COLORS.urgence, color: "white",
                            }}>CCMU 1</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="label">Douleur — Localisation</label>
                    <select
                      className="motif-select"
                      value={form.douleurLoc}
                      onChange={(e: ChangeEvent<HTMLSelectElement>) => set("douleurLoc", e.target.value)}
                    >
                      <option value="">— Aucune douleur / Non précisé —</option>
                      {["Thorax / Poitrine", "Abdomen / Ventre", "Tête / Nuque", "Membre supérieur", "Membre inférieur", "Dos / Colonne", "Généralisée"].map(l => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                  {form.douleurLoc && (
                    <div>
                      <label className="label">
                        Intensité de la douleur — {form.douleurEval ? `${form.douleurIntensity}/10` : "Non évaluable"}
                      </label>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
                        <input
                          type="range" min={0} max={10} step={1}
                          value={form.douleurIntensity}
                          className="slider-track"
                          disabled={!form.douleurEval}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => set("douleurIntensity", Number(e.target.value))}
                          style={{ flex: 1, opacity: form.douleurEval ? 1 : 0.4 }}
                        />
                        <div style={{
                          minWidth: 36, textAlign: "center",
                          fontSize: 20, fontWeight: 700, color: COLORS.principal,
                        }}>
                          {form.douleurEval ? form.douleurIntensity : "—"}
                        </div>
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, color: "#5A7A8A" }}>
                        <input
                          type="checkbox"
                          checked={!form.douleurEval}
                          onChange={(e: ChangeEvent<HTMLInputElement>) => set("douleurEval", !e.target.checked)}
                          style={{ accentColor: COLORS.accent, width: 15, height: 15 }}
                        />
                        Victime incapable d'évaluer la douleur (enfant, confusion)
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="section-card">
                <div className="section-title"><span>🩸</span> Saignement, Profil &amp; Évolution</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div>
                    <label className="label">Saignement visible</label>
                    <div style={{ display: "flex", gap: 8 }}>
                      {( [
                        { val: "non", label: "Aucun" },
                        { val: "modere", label: "Modéré" },
                        { val: "massif", label: "Massif / Incontrôlé" },
                      ] as SaignementOption[] ).map(o => (
                        <div
                          key={o.val}
                          className={`radio-card ${form.saignement === o.val ? "selected" : ""}`}
                          onClick={() => set("saignement", o.val)}
                          style={{
                            flex: 1,
                            borderColor: form.saignement === o.val && o.val === "massif" ? COLORS.urgence : undefined,
                            background: form.saignement === o.val && o.val === "massif" ? COLORS.urgence : undefined,
                          }}
                        >
                          <div className="radio-dot" />
                          {o.label}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div>
                      <label className="label">Tranche d'âge *</label>
                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        {( [
                          { val: "nourrisson", label: "Nourrisson", sub: "< 1 an" },
                          { val: "enfant", label: "Enfant", sub: "1 – 12 ans" },
                          { val: "adulte", label: "Adulte", sub: "13 – 74 ans" },
                          { val: "senior", label: "Senior", sub: "> 75 ans" },
                        ] as AgeOption[] ).map(o => (
                          <div
                            key={o.val}
                            className={`radio-card ${form.ageGroupe === o.val ? "selected" : ""}`}
                            onClick={() => set("ageGroupe", o.val)}
                          >
                            <div className="radio-dot" />
                            <div>
                              <span style={{ fontWeight: 600 }}>{o.label}</span>
                              <span style={{ fontSize: 11, marginLeft: 6, opacity: 0.6 }}>{o.sub}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="label">Évolution de l'état *</label>
                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        {( [
                          { val: "stable", label: "Stable", color: COLORS.stable },
                          { val: "aggrave", label: "S'aggrave", color: COLORS.urgence },
                          { val: "fluctuant", label: "Fluctuant", color: COLORS.alerte },
                          { val: "ameliore", label: "S'améliore", color: "#3D6E8A" },
                        ] as EvolutionOption[] ).map(o => (
                          <div
                            key={o.val}
                            onClick={() => set("evolution", o.val)}
                            style={{
                              display: "flex", alignItems: "center", gap: 10,
                              padding: "11px 14px", borderRadius: 8, cursor: "pointer",
                              border: form.evolution === o.val ? `2px solid ${o.color}` : "1.5px solid #D0CDC6",
                              background: form.evolution === o.val ? `${o.color}18` : "#F5F4F0",
                              transition: "all 0.15s",
                            }}
                          >
                            <div style={{ width: 10, height: 10, borderRadius: "50%", background: o.color, flexShrink: 0 }} />
                            <span style={{ fontSize: 13, fontWeight: 600, color: COLORS.principal }}>{o.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="label">Notes complémentaires <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0, color: "#B0B8BC" }}>— optionnel</span></label>
                    <textarea
                      className="form-input"
                      rows={3}
                      placeholder="Antécédents connus, allergies, médicaments, contexte particulier…"
                      value={form.notes}
                      onChange={(e: ChangeEvent<HTMLTextAreaElement>) => set("notes", e.target.value)}
                      style={{ resize: "vertical" }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ─── STEP 3: CONFIRMATION ─── */}
          {currentStep === 2 && (
            <>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: 26, fontWeight: 700, color: COLORS.principal, marginBottom: 4,
                }}>Confirmation du dossier</h1>
                <p style={{ fontSize: 14, color: "#7A8E96" }}>
                  Vérifiez les informations avant de lancer l'analyse de triage.
                </p>
              </div>

              <div className="section-card">
                <div className="section-title">📍 Localisation</div>
                <div className="summary-row"><span className="summary-key">Adresse</span><span className="summary-val">{form.adresse || "—"}</span></div>
                <div className="summary-row"><span className="summary-key">Type de lieu</span><span className="summary-val">{form.typeLieu || "—"}</span></div>
                <div className="summary-row"><span className="summary-key">Accès</span><span className="summary-val">{form.acces || "—"}</span></div>
                <div className="summary-row"><span className="summary-key">Victimes</span>
                  <span className="summary-val" style={{ color: form.nbVictimes >= 5 ? COLORS.urgence : COLORS.principal }}>
                    {form.nbVictimes >= 10 ? "10+" : form.nbVictimes}
                    {form.nbVictimes >= 5 ? " ⚠" : ""}
                  </span>
                </div>
                {form.risques.length > 0 && (
                  <div className="summary-row">
                    <span className="summary-key">Risques</span>
                    <span className="summary-val" style={{ color: COLORS.alerte }}>
                      {form.risques.join(", ")}
                    </span>
                  </div>
                )}
              </div>

              <div className="section-card">
                <div className="section-title">🩺 Clinique</div>
                <div className="summary-row"><span className="summary-key">Motif</span><span className="summary-val">{form.motif || "—"}</span></div>
                <div className="summary-row">
                  <span className="summary-key">Conscience</span>
                  <span className="summary-val" style={{
                    color: form.conscience === "inconscient" ? COLORS.urgence : form.conscience === "confus" ? COLORS.alerte : COLORS.stable
                  }}>
                    {form.conscience === "alerte" ? "Alerte" : form.conscience === "confus" ? "Confus" : form.conscience === "inconscient" ? "Ne répond pas ⚠" : "—"}
                  </span>
                </div>
                <div className="summary-row">
                  <span className="summary-key">Respiration</span>
                  <span className="summary-val" style={{
                    color: form.respiration === "absente" ? COLORS.urgence : COLORS.principal
                  }}>
                    {form.respiration || "—"}{form.respiration === "absente" ? " ⚠ ARRÊT" : ""}
                  </span>
                </div>
                {form.douleurLoc && (
                  <div className="summary-row">
                    <span className="summary-key">Douleur</span>
                    <span className="summary-val">{form.douleurLoc} — {form.douleurEval ? `${form.douleurIntensity}/10` : "Non évaluable"}</span>
                  </div>
                )}
                <div className="summary-row"><span className="summary-key">Saignement</span><span className="summary-val">{form.saignement || "Non précisé"}</span></div>
                <div className="summary-row"><span className="summary-key">Tranche d'âge</span><span className="summary-val">{form.ageGroupe || "—"}</span></div>
                <div className="summary-row">
                  <span className="summary-key">Évolution</span>
                  <span className="summary-val" style={{ color: form.evolution === "aggrave" ? COLORS.urgence : COLORS.principal }}>
                    {form.evolution || "—"}
                  </span>
                </div>
                {form.notes && (
                  <div className="summary-row"><span className="summary-key">Notes</span><span className="summary-val">{form.notes}</span></div>
                )}
              </div>

              <div style={{
                padding: "16px 20px", borderRadius: 12,
                background: "rgba(33,54,68,0.05)",
                border: "1px solid rgba(33,54,68,0.15)",
                fontSize: 13, color: "#5A7A8A", lineHeight: 1.6,
              }}>
                🔒 Ces données seront transmises chiffrées au <strong>Triage Predictor</strong> via l'API Gateway. 
                L'analyse heuristique s'effectuera en moins de <strong>30 ms</strong>.
              </div>
            </>
          )}

        </div>

        {/* Navigation */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          marginTop: 28, paddingTop: 20,
          borderTop: "1px solid rgba(33,54,68,0.1)",
        }}>
          <button
            className="btn-secondary"
            onClick={(e: MouseEvent<HTMLButtonElement>) => currentStep > 0 && goTo(currentStep - 1)}
            style={{ visibility: currentStep === 0 ? "hidden" : "visible" }}
          >
            ← Retour
          </button>

          <div style={{ display: "flex", gap: 6 }}>
            {steps.map((_, i) => (
              <div key={i} style={{
                width: i === currentStep ? 20 : 6,
                height: 6, borderRadius: 3,
                background: i === currentStep ? COLORS.principal : i < currentStep ? COLORS.stable : "#D0CDC6",
                transition: "all 0.3s",
              }} />
            ))}
          </div>

          {currentStep < 2 ? (
            <button
              className="btn-primary"
              disabled={!canProceed}
              onClick={() => goTo(currentStep + 1)}
            >
              Continuer →
            </button>
          ) : (
            <button
              className="btn-primary"
              onClick={handleSubmit}
              style={{ background: COLORS.urgence, minWidth: 180 }}
            >
              🚨 Lancer le triage
            </button>
          )}
        </div>
      </main>
    </div>
  );
}