import { Controller, Post, Body } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TriageService } from './triage.service';
import { MetricsService } from '../metrics/metrics.service';
import { PatientInputDto } from './dto/patient-input.dto';
import { TriageOutputDto } from './dto/triage-output.dto';

@ApiTags('Triage')
@Controller('triage')
export class TriageController {
  constructor(
    private triageService: TriageService,
    private metricsService: MetricsService,
  ) {}

  @Post('predict')
  @ApiOperation({
    summary: 'Prédire le CCMU',
    description: `
Compromise 7: Précision du triage vs Rapidité de réponse
- Charge BASSE (< 60 req/min) → Utilise ML précis (~800ms)
- Charge HAUTE (> 60 req/min) → Bascule vers heuristique rapide (~30ms)

Le système mesure automatiquement et décide quelle stratégie utiliser.
    `,
  })
  @ApiResponse({
    status: 200,
    description: 'Prédiction CCMU réussie',
    type: TriageOutputDto,
  })
  async predict(
    @Body() patientData: PatientInputDto,
  ): Promise<TriageOutputDto> {
    const globalStart = Date.now();

    // 🎯 Décision : charge élevée = heuristique rapide, sinon ML
    const recentRequestCount = this.metricsService.getRequestCount(60000); // 60s window
    const useHeuristic = recentRequestCount > 60; // Seuil : 60 req/min

    // Traiter
    let result: TriageOutputDto;
    if (useHeuristic) {
      result = this.triageService.triageHeuristic(patientData);
      console.log(
        `⚡ HEURISTIC | ${recentRequestCount} req/60s | CCMU=${result.ccmu}`,
      );
    } else {
      result = await this.triageService.triageML(patientData);
      console.log(
        `🧠 ML       | ${recentRequestCount} req/60s | CCMU=${result.ccmu}`,
      );
    }

    const globalLatency = Date.now() - globalStart;

    // Enregistrer métrique
    this.metricsService.recordTriageMetric({
      method: result._metadata.method_used,
      latency: globalLatency,
      ccmu: result.ccmu,
      timestamp: new Date(),
    });

    // Valider QA-PERF-01
    if (globalLatency > 3000) {
      console.warn(
        `⚠️  QA-PERF-01 FAILED: ${globalLatency}ms > 3000ms (deadline)`,
      );
    } else {
      console.log(`✅ QA-PERF-01 PASSED: ${globalLatency}ms ≤ 3000ms`);
    }

    // Mettre à jour metadata avec latence réelle
    result._metadata.latency_ms = globalLatency;
    result._metadata.request_count_60s = recentRequestCount;

    return result;
  }

  @Post('metrics')
  @ApiOperation({
    summary: 'Obtenir les métriques agrégées',
  })
  @ApiResponse({
    status: 200,
    description: 'Statistiques de triage',
  })
  getMetrics() {
    return this.metricsService.getStats();
  }
}
