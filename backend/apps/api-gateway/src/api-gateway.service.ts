import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class ApiGatewayService {
  private readonly triageUrl: string;
  private readonly routeUrl: string;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {
    this.triageUrl = this.config.getOrThrow<string>('TRIAGE_SERVICE_URL');
    this.routeUrl = this.config.getOrThrow<string>('ROUTE_SERVICE_URL');
  }

  // ── Triage ──────────────────────────────────────────────────
  async predictTriage(body: any) {
    console.log('BODY:', body);
    const { data } = await firstValueFrom(
      this.http.post(`${this.triageUrl}/triage/predict`, body),
    );
    return data;
  }

  async getTriageMetrics() {
    const { data } = await firstValueFrom(
      this.http.post(`${this.triageUrl}/triage/metrics`),
    );
    return data;
  }

  // ── Route ───────────────────────────────────────────────────
  async computeRoute(patientCoords: any) {
    const { data } = await firstValueFrom(
      this.http.post(`${this.routeUrl}/route/calculate`, patientCoords),
    );
    return data;
  }
}