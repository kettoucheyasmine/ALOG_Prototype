// route/route.service.ts
// ── Couche Application : orchestration du pipeline Pipe-Filter ──
// Ne fait PAS de calculs directs — délègue à RoutingEngine (couche Domaine)

import { Injectable, Logger } from '@nestjs/common';
import { RouteInputDto }       from './dto/route-input.dto';
import { RouteOutputDto }      from './dto/route-output.dto';
import { RoutingEngine, PatientCoords } from './routing.engine';
import { RedisService }        from '../cache/redis.service';
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service';

@Injectable()
export class RouteService {
  private readonly logger = new Logger(RouteService.name);
  private readonly TRAFFIC_TTL  = 30;  // secondes — fraîcheur trafic
  private readonly HOSPITAL_TTL = 60;  // secondes — disponibilités hôpitaux

  constructor(
    private readonly routingEngine:   RoutingEngine,         // couche Domaine
    private readonly redisService:    RedisService,           // couche Infrastructure
    private readonly circuitBreaker:  CircuitBreakerService,  // couche Infrastructure
  ) {}

  private async geocodeAddress(address: string): Promise<PatientCoords> {
  const cacheKey = `geocode:${address}`;

  // Cache Redis — une adresse ne change pas de coordonnées
  const cached = await this.redisService.get(cacheKey);
  if (cached) return JSON.parse(cached);

  try {
    const encoded = encodeURIComponent(address);
    const url = `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`;
    
    const response = await fetch(url, {
      headers: { 'User-Agent': 'EmergencyRoute/1.0' } // requis par Nominatim
    });
    const data = await response.json() as Array<{
      lat: string;
      lon: string;
    }>;

    if (data.length === 0) throw new Error('Adresse introuvable');

    const coords: PatientCoords = {
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon),
    };

    // TTL long — une adresse ne bouge pas
    await this.redisService.set(cacheKey, JSON.stringify(coords), 3600);
    return coords;

  } catch {
    // Fallback : centre d'Alger si géocodage échoue
    this.logger.warn(`Géocodage échoué pour "${address}" — fallback centre Alger`);
    return { lat: 36.7538, lng: 3.0588 };
  }
}

  async calculate(input: RouteInputDto): Promise<RouteOutputDto> {
    const start = Date.now();

    // Coordonnées patient — reçues du frontend via DTO
    const patientCoords = await this.geocodeAddress(input.patientAddress);

    // ── PIPELINE PIPE-FILTER : filtres en parallèle ──────────────────
    // Gain de temps : ~200ms au lieu de ~450ms séquentiel
    const [trafficData, phase1Result] = await Promise.all([
      this.getTrafficData(input.patientAddress),      // filtre 1 : trafic (Redis + CB)
      this.routingEngine.computePhase1(patientCoords), // filtre 2 : Véhicule → Patient
    ]);
    // ─────────────────────────────────────────────────────────────────

    // Sélection hôpital — après Phase 1 (besoin coords patient)
    // Délégué à RoutingEngine → HospitalService (respect Layered)
    const hospital = this.routingEngine.selectHospital(
      patientCoords,
      input.requiredSpecialties,
      input.ccmu,
    );

    // Phase 2 : Patient → Hôpital (séquentielle : besoin de l'hôpital cible)
    const phase2Result = this.routingEngine.computePhase2(hospital);

    const latency_ms = Date.now() - start;

    this.logger.log(
      `Route calculée en ${latency_ms}ms | ` +
      `patient: (${patientCoords.lat.toFixed(4)}, ${patientCoords.lng.toFixed(4)}) | ` +
      `hôpital: ${hospital.name} (${hospital.distance_km}km) | ` +
      `cache_hit: ${trafficData.fromCache} | ` +
      `circuit_breaker: ${this.circuitBreaker.isOpen()}`,
    );

    return {
      hospital: {
        id:            hospital.id,
        name:          hospital.name,
        distance_km:   hospital.distance_km,
        eta_min:       hospital.eta_min,
        availableBeds: hospital.availableBeds,
        specialties:   hospital.specialties,
        address:       hospital.address,
        status:        hospital.status,
        lat:           hospital.lat,
        lng:           hospital.lng,
      },
      phase1_km:            phase1Result.distance_km,
      phase1_eta_min:       phase1Result.eta_min,
      phase2_km:            phase2Result.distance_km,
      phase2_eta_min:       phase2Result.eta_min,
      total_eta_min:        phase1Result.eta_min + phase2Result.eta_min,
      latency_ms,
      cache_hit:            trafficData.fromCache,
      circuit_breaker_open: this.circuitBreaker.isOpen(),
      traffic_level:        trafficData.congestionLevel,
      waypoints: [
        { label: 'Ambulance',  lat: patientCoords.lat + 0.01, lng: patientCoords.lng + 0.01 },
        { label: 'Patient',    lat: patientCoords.lat,         lng: patientCoords.lng },
        { label: hospital.name, lat: hospital.lat,             lng: hospital.lng },
      ],
    };
  }

  // ── Filtre Infrastructure : données trafic (Redis TTL 30s + Circuit Breaker) ──
  private async getTrafficData(address: string) {
    const cacheKey = `traffic:${address}`;

    // Niveau 1 — cache Redis
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.debug('Traffic → Redis HIT');
      return { ...JSON.parse(cached), fromCache: true };
    }

    // Niveau 2 — API externe protégée par Circuit Breaker (timeout 2s)
    const fresh = await this.circuitBreaker.call(async () => {
      // Production : Google Maps Platform / Here Traffic API
      await new Promise(r => setTimeout(r, 80 + Math.random() * 120));
      return {
        congestionLevel: Math.random() > 0.7 ? 'high' : 'normal',
      };
    });

    if (fresh) {
      await this.redisService.set(cacheKey, JSON.stringify(fresh), this.TRAFFIC_TTL);
      return { ...fresh, fromCache: false };
    }

    // Niveau 3 — Circuit ouvert → données neutres (dégradé gracieux)
    this.logger.warn('Traffic API indisponible — mode dégradé actif');
    return { congestionLevel: 'unknown', fromCache: false };
  }
}