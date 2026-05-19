// route/dto/route-output.dto.ts

export class RouteOutputDto {
  hospital: {
    id: string;
    name: string;
    distance_km: number;
    eta_min: number;
    availableBeds: number;
    specialties: string[];
    address: string;
    status: 'available' | 'limited' | 'critical';
    lat: number;   // coordonnées pour affichage carte frontend
    lng: number;
  };

  phase1_km: number;
  phase1_eta_min: number;
  phase2_km: number;
  phase2_eta_min: number;
  total_eta_min: number;

  latency_ms: number;
  cache_hit: boolean;
  circuit_breaker_open: boolean;
  traffic_level: string;  // 'normal' | 'high' | 'unknown'

  // Waypoints enrichis avec coords GPS — prêts pour affichage carte
  waypoints: {
    label: string;
    lat: number;
    lng: number;
  }[];
}