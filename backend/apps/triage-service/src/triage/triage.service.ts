import { Injectable } from '@nestjs/common';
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
    // Simule le temps d'inférence XGBoost
    await this.sleep(750);

    const ccmu = this.computeCCMU_ML(patientData);
    const vehicle = this.mapCCMUtoVehicle(ccmu);
    const specialty = this.mapCCMUtoSpecialty(ccmu);

    return {
      ccmu,
      vehicle,
      specialty,
      _metadata: {
        latency_ms: 750,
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

    // Decision tree simple
    if (!patientData.conscious) {
      ccmu = 1; // Urgence absolue
    } else if (patientData.heartRate > 120 || patientData.breathingRate > 25) {
      ccmu = 2; // Urgence très urgente
    } else if (patientData.pain > 7) {
      ccmu = 2;
    } else if (patientData.temperature > 39 || patientData.temperature < 36) {
      ccmu = 3;
    } else {
      ccmu = 4; // Urgence relative
    }

    const vehicle = this.mapCCMUtoVehicle(ccmu);
    const specialty = this.mapCCMUtoSpecialty(ccmu);
    const latency = Date.now() - startTime;

    return {
      ccmu,
      vehicle,
      specialty,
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
    let score = 0;

    // Conscience : très important
    score += data.conscious ? 0 : 3;

    // Fréquence cardiaque (normal 60-100 bpm)
    if (data.heartRate < 40 || data.heartRate > 140) score += 3;
    else if (data.heartRate < 50 || data.heartRate > 120) score += 2;
    else if (data.heartRate < 60 || data.heartRate > 100) score += 1;

    // Fréquence respiratoire (normal 12-20 bpm)
    if (data.breathingRate < 10 || data.breathingRate > 30) score += 3;
    else if (data.breathingRate < 12 || data.breathingRate > 25) score += 2;
    else if (data.breathingRate < 14 || data.breathingRate > 22) score += 1;

    // Douleur
    score += Math.ceil(data.pain / 3.3); // 0-10 → 0-3

    // Température (normal 36.5-37.5°C)
    if (data.temperature < 35 || data.temperature > 40) score += 2;
    else if (data.temperature < 36 || data.temperature > 39) score += 1;

    // Normaliser à 1-5
    const ccmu = Math.max(1, Math.min(5, Math.round(score / 4)));
    return ccmu;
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
