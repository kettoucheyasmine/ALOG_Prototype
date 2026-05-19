import { Injectable } from '@nestjs/common';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { PatientInputDto } from './dto/patient-input.dto';
import { TriageOutputDto } from './dto/triage-output.dto';
import { MetricsService } from '../metrics/metrics.service';

@Injectable()
export class TriageService {
  constructor(private metricsService: MetricsService) {}

  /**
   * Triage ML précis - Simule XGBoost avec ~800ms latence
   * Logique : calcule un score nuancé basé sur tous les paramètres
   */
  async triageML(patientData: PatientInputDto): Promise<TriageOutputDto> {
    const simulatedLatency = 450;
    await this.sleep(simulatedLatency);

    const ccmu = await this.predictMLWithPython(patientData);
    const vehicle = this.mapCCMUtoVehicle(ccmu);
    const specialty = this.mapCCMUtoSpecialty(ccmu);

    return {
      ccmu,
      vehicle,
      specialty,
      adresse: patientData.adresse,
      _metadata: {
        latency_ms: simulatedLatency,
        method_used: 'ML',
        request_count_60s: this.metricsService.getRequestCount(),
      },
    };
  }

  /**
   * Triage Heuristique rapide - ~20-30ms
   * Logique : simple decision tree sur conscience + FC + FR + douleur + temp
   */
  triageHeuristic(patientData: PatientInputDto): TriageOutputDto {
    // Pas d'await, exécution instantanée
    const startTime = Date.now();

    let ccmu = 3; // Défaut : urgence relative

    // Decision tree enrichi avec les données exactement fournies par le formulaire frontend
    if ((patientData.conscience || '').toLowerCase() === 'inconscient') {
      ccmu = 1; // Urgence absolue
    } else if (this.hasLifeThreateningPattern(patientData)) {
      ccmu = 1;
    } else if (
      (patientData.respiration || '').toLowerCase() === 'absente' ||
      (patientData.respiration || '').toLowerCase() === 'rapide' ||
      (typeof patientData.douleurIntensity === 'number' && patientData.douleurIntensity > 7) ||
      (patientData.saignement || '').toLowerCase() === 'massif'
    ) {
      ccmu = 2; // Urgence très urgente
    } else if (this.isDeteriorating(patientData)) {
      ccmu = 2;
    } else {
      ccmu = 4; // Urgence relative
    }

    if (ccmu > 2 && this.hasModerateRiskFactors(patientData)) {
      ccmu = 3;
    }

    const vehicle = this.mapCCMUtoVehicle(ccmu);
    const specialty = this.mapCCMUtoSpecialty(ccmu);
    const latency = Date.now() - startTime;

    return {
      ccmu,
      vehicle,
      specialty,
      adresse: patientData.adresse,
      _metadata: {
        latency_ms: latency,
        method_used: 'HEURISTIC',
        request_count_60s: this.metricsService.getRequestCount(),
      },
    };
  }

  /**
   * Calcul ML : score nuancé (utilise tous les paramètres)
   */
  private computeCCMU_ML(data: PatientInputDto): number {
    // Utilise uniquement les champs littéraux fournis par le formulaire frontend.
    let score = 0;

    // Conscience
    const conscience = (data.conscience || '').toLowerCase();
    if (conscience === 'inconscient') score += 120;
    else if (conscience === 'confus') score += 40;

    // Respiration
    const resp = (data.respiration || '').toLowerCase();
    if (resp === 'absente') score += 110;
    else if (resp === 'rapide' || resp === 'lente') score += 35;

    // Douleur (si évaluée)
    if (data.douleurEval && typeof data.douleurIntensity === 'number') {
      score += Math.min(30, Math.round((data.douleurIntensity / 10) * 30));
    } else if (!data.douleurEval && data.douleurLoc) {
      // douleur non évaluée mais localisée
      score += 10;
    }

    // Saignement
    if (data.saignement) {
      const s = data.saignement.toLowerCase();
      if (s.includes('massif')) score += 60;
      else if (s.includes('modere') || s.includes('modéré')) score += 18;
    }

    // Risques environnementaux
    if (Array.isArray(data.risques) && data.risques.length > 0) score += Math.min(12, data.risques.length * 4);

    // Motif (mots-clés)
    if (data.motif) {
      const motif = data.motif.toLowerCase();
      if (/(arrêt cardiaque|avc|convulsions|étouffement|intoxication|accident de la route|accouchement imminent|trauma)/.test(motif)) score += 50;
      else if (/(douleur thoracique|difficultés respiratoires|palpitations|allergie sévère|perte de connaissance)/.test(motif)) score += 20;
    }

    // Évolution
    if (data.evolution) {
      const ev = data.evolution.toLowerCase();
      if (/(aggrave|aggrav|rapid|pire|dégrad)/.test(ev)) score += 25;
      else if (/(stable|ameliore)/.test(ev)) score += 0;
    }

    // Tranche d'âge
    if (data.ageGroupe) {
      const ag = data.ageGroupe.toLowerCase();
      if (ag.includes('nourrisson') || ag.includes('enfant')) score += 12;
      else if (ag.includes('senior')) score += 12;
    }

    // Notes libres et autres champs non numérisés : pas utilisés pour ne rien inventer

    // Seuils pour CCMU (conservateurs)
    if (score > 140) return 1;
    if (score > 90) return 2;
    if (score > 55) return 3;
    if (score > 30) return 4;
    return 5;
  }

  private estimateConfidence(rawScore: number, features: string[]): number {
    // Estime la confiance 50-98% selon la clarté des signaux
    let base = 60;
    // Strong signals increase confidence
    if (features.includes('unconscious') || features.includes('no_breathing') || features.includes('critical_motif')) base += 20;
    if (features.includes('massive_bleed') || features.includes('worsening')) base += 10;
    // More features -> higher confidence up to a limit
    base += Math.min(18, features.length * 2);
    // Adjust with rawScore magnitude
    if (rawScore > 100) base += 6;
    else if (rawScore < 20) base -= 6;

    return Math.max(40, Math.min(98, Math.round(base)));
  }

  private getAdditionalFormSeverityPoints(data: PatientInputDto): number {
    let extra = 0;

    if (data.ageGroupe) {
      const ageGroup = data.ageGroupe.toLowerCase();
      if (ageGroup.includes('senior') || ageGroup.includes('âg')) extra += 1;
      if (ageGroup.includes('enfant') || ageGroup.includes('bébé')) extra += 1;
    }

    if (data.motif) {
      const motif = data.motif.toLowerCase();
      if (/(arrêt cardiaque|avc|convulsions|étouffement|intoxication|accident de la route|trauma)/.test(motif)) {
        extra += 2;
      } else if (/(douleur thoracique|palpitations|difficultés respiratoires|allergie sévère)/.test(motif)) {
        extra += 1;
      }
    }

    if (data.evolution) {
      const evolution = data.evolution.toLowerCase();
      if (/(aggrav|rapid|pire|dégrad)/.test(evolution)) extra += 2;
      else if (/(stable|inchangé|léger)/.test(evolution)) extra += 0;
    }

    if (data.saignement) {
      const bleeding = data.saignement.toLowerCase();
      if (bleeding.includes('massif')) extra += 2;
      else if (bleeding.includes('modere') || bleeding.includes('modéré')) extra += 1;
    }

    if (Array.isArray(data.risques)) {
      extra += Math.min(2, data.risques.length);
    }

    return extra;
  }

  private hasLifeThreateningPattern(data: PatientInputDto): boolean {
    if (!data.motif) return false;
    const motif = data.motif.toLowerCase();
    return /arrêt cardiaque|avc|convulsions|étouffement|intoxication|trauma crânien|palpitations/.test(motif);
  }

  private isDeteriorating(data: PatientInputDto): boolean {
    return data.evolution
      ? /(aggrav|rapid|pire|dégrad)/.test(data.evolution.toLowerCase())
      : false;
  }

  private async predictMLWithPython(data: PatientInputDto): Promise<number> {
    const mlScript = path.resolve(__dirname, '..', '..', 'ml', 'predict.py');
    const python = process.env.PYTHON_PATH || process.env.PYTHON || 'python';
    const execFileAsync = promisify(execFile);
    const payload = JSON.stringify(data);

    try {
      const { stdout, stderr } = await execFileAsync(python, [mlScript, payload], {
        cwd: path.dirname(mlScript),
        maxBuffer: 10_485_760,
      });
      if (stderr) {
        console.warn('Python ML stderr:', stderr);
      }
      const parsed = JSON.parse(stdout.trim());
      if (parsed && typeof parsed.ccmu === 'number') {
        return parsed.ccmu;
      }
      console.warn('Python ML returned invalid payload, falling back to internal rule', parsed);
    } catch (error) {
      console.warn('Python ML prediction failed, falling back to internal rule:', error);
    }
    return this.computeCCMU_ML(data);
  }

  private hasModerateRiskFactors(data: PatientInputDto): boolean {
    return Array.isArray(data.risques) && data.risques.length > 0;
  }

  private mapCCMUtoVehicle(ccmu: number): string {
    // CCMU 1-2: urgences graves → SMUR (médicalisé)
    // CCMU 3: urgences → VSAV (vsl renforcé)
    // CCMU 4-5: peu urgent → VSL (transport simple)
    const mapping: Record<number, string> = {
      1: 'SMUR',
      2: 'SMUR',
      3: 'VSAV',
      4: 'VSAV',
      5: 'VSL',
    };
    return mapping[ccmu] || 'VSL';
  }

  private mapCCMUtoSpecialty(ccmu: number): string[] {
    const mapping: Record<number, string[]> = {
      1: ['Réanimation', 'Urgences'],
      2: ['Urgences', 'Chirurgie'],
      3: ['Urgences'],
      4: ['Médecine générale'],
      5: ['Médecine générale'],
    };
    return mapping[ccmu] || ['Médecine générale'];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
