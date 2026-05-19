// routing/routing.engine.ts
// ── Couche Domaine : calculs purs de routage ──
// Responsabilité unique : Phase 1 et Phase 2, sans logique métier hôpital

import { Injectable } from '@nestjs/common';
import { HospitalService, HospitalWithDistance } from '../hospital/hospital.service';

export interface PhaseResult {
  distance_km: number;
  eta_min: number;
}

export interface PatientCoords {
  lat: number;
  lng: number;
}

@Injectable()
export class RoutingEngine {

  constructor(private readonly hospitalService: HospitalService) {}

  // ── Phase 1 : Véhicule → Patient ──
  // Simulation A*/Dijkstra — à remplacer par OSRM/GraphHopper en production
  async computePhase1(patientCoords: PatientCoords): Promise<PhaseResult> {
    await new Promise(r => setTimeout(r, 50 + Math.random() * 100));

    // Ambulance positionnée aléatoirement dans Alger
    const ambulanceLat = 36.70 + Math.random() * 0.10;
    const ambulanceLng = 2.98  + Math.random() * 0.20;

    const distance_km = this.hospitalService.haversine(
      ambulanceLat, ambulanceLng,
      patientCoords.lat, patientCoords.lng,
    );

    return {
      distance_km,
      // Vitesse ambulance Phase 1 : plus rapide (sirènes) ≈ 35 km/h
      eta_min: Math.round((distance_km / 35) * 60),
    };
  }

  // ── Phase 2 : Patient → Hôpital ──
  // Reçoit directement l'hôpital déjà enrichi (distance calculée par HospitalService)
  computePhase2(hospital: HospitalWithDistance): PhaseResult {
    return {
      distance_km: hospital.distance_km,
      eta_min:     hospital.eta_min,
    };
  }

  // ── Sélection hôpital — délègue à HospitalService ──
  selectHospital(
    patientCoords: PatientCoords,
    requiredSpecialties: string[],
    ccmu: number,
  ): HospitalWithDistance {
    return this.hospitalService.findBest(
      patientCoords.lat,
      patientCoords.lng,
      requiredSpecialties,
      ccmu,
    );
  }
}