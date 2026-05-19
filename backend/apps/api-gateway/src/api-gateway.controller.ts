import { Controller, Post, Body } from '@nestjs/common';
import { ApiGatewayService } from './api-gateway.service';

@Controller()
export class ApiGatewayController {
  constructor(private readonly apiGatewayService: ApiGatewayService) {}

  // ── Triage endpoints ────────────────────────────────────────
  @Post('triage/predict')
  predictTriage(@Body() body: any) {
    return this.apiGatewayService.predictTriage(body);
  }

  @Post('triage/metrics')
  getTriageMetrics() {
    return this.apiGatewayService.getTriageMetrics();
  }

  // ── Route endpoints ─────────────────────────────────────────
  @Post('route/calculate')
  computeRoute(@Body() patientCoords: any) {
    return this.apiGatewayService.computeRoute(patientCoords);
  }
}