import { Injectable } from '@nestjs/common';

export interface Hospital {
  id: string;
  name: string;
  lat: number;
  lng: number;
  availableBeds: number;
  specialties: string[];
  address: string;
  status: 'available' | 'limited' | 'critical';
}

// HospitalWithDistance — enrichi après calcul Haversine
export interface HospitalWithDistance extends Hospital {
  distance_km: number;
  eta_min: number;
}

const HOSPITALS: Hospital[] = [
  {
    id: 'H1',
    name: 'CHU Mustapha Pacha',
    lat: 36.7372, lng: 3.0875,
    availableBeds: 4,
    specialties: ['Urgences', 'Chirurgie', 'Réanimation', 'Cardiologie', 'Neurologie'],
    address: 'Pl. du 1er Mai, Alger',
    status: 'available',
  },
  {
    id: 'H2',
    name: 'Hôpital Parnet',
    lat: 36.7441, lng: 3.1580,
    availableBeds: 2,
    specialties: ['Urgences', 'Chirurgie', 'Pédiatrie'],
    address: 'Hussein Dey, Alger',
    status: 'limited',
  },
  {
    id: 'H3',
    name: 'Clinique Aïn Naâdja',
    lat: 36.6897, lng: 3.0456,
    availableBeds: 0,
    specialties: ['Urgences', 'Médecine générale'],
    address: 'Aïn Naâdja, Alger',
    status: 'critical',
  },
  {
    id: 'H4',
    name: 'CHU Beni Messous',
    lat: 36.7731, lng: 2.9892,
    availableBeds: 7,
    specialties: ['Urgences', 'Chirurgie', 'Réanimation', 'Neurologie', 'Cardiologie'],
    address: 'Beni Messous, Alger',
    status: 'available',
  },
];

@Injectable()
export class HospitalService {

  // ── Haversine : distance à vol d'oiseau entre deux points GPS ──
  // Formule standard — précision suffisante pour distances urbaines < 50km
  haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // rayon Terre en km
    const toRad = (deg: number) => (deg * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm = R * c;

    // Facteur de tortuosité urbaine × 1.3 (routes non rectilignes)
    return Math.round(distanceKm * 1.3 * 10) / 10;
  }

  // ── Enrichit chaque hôpital avec distance + ETA depuis les coords patient ──
  private enrich(patientLat: number, patientLng: number): HospitalWithDistance[] {
    return HOSPITALS.map(h => {
      const distance_km = this.haversine(patientLat, patientLng, h.lat, h.lng);
      return {
        ...h,
        distance_km,
        // ETA : vitesse moyenne ambulance en zone urbaine ≈ 27 km/h (trafic + feux)
        eta_min: Math.round((distance_km / 27) * 60),
      };
    });
  }

  // ── Sélection du meilleur hôpital selon spécialités, CCMU et distance ──
  findBest(
    patientLat: number,
    patientLng: number,
    requiredSpecialties: string[],
    ccmu: number,
  ): HospitalWithDistance {
    const enriched = this.enrich(patientLat, patientLng);

    // Filtre métier : spécialité requise + capacité selon gravité CCMU
    const eligible = enriched.filter(h => {
      const hasSpecialty = requiredSpecialties.some(s => h.specialties.includes(s));
      const hasCapacity  = ccmu <= 2
        ? h.availableBeds > 0       // CCMU 1-2 : lit obligatoire (urgence absolue)
        : h.status !== 'critical';  // CCMU 3-5 : hôpital saturé interdit
      return hasSpecialty && hasCapacity;
    });

    // Fallback : si aucun hôpital éligible, prendre le moins saturé
    const pool = eligible.length > 0
      ? eligible
      : enriched.filter(h => h.status !== 'critical');

    // Score pondéré : distance 60% + pénalité lits 40%
    return pool.reduce((best, h) => {
      const score = (c: HospitalWithDistance) =>
        c.distance_km * 0.6 +
        (c.availableBeds === 0 ? 20 : 10 - c.availableBeds) * 0.4;
      return score(h) < score(best) ? h : best;
    });
  }

  getAll(): Hospital[] {
    return HOSPITALS;
  }

  // Génère des coordonnées patient aléatoires dans Alger (pour les tests)
  generatePatientCoords(): { lat: number; lng: number } {
    return {
      lat: 36.70 + Math.random() * 0.10,
      lng: 2.98  + Math.random() * 0.20,
    };
  }
}