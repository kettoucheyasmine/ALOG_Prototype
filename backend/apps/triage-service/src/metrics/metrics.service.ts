import { Injectable } from '@nestjs/common';

export interface TriageMetric {
  method: 'ML' | 'HEURISTIC';
  latency: number;
  ccmu: number;
  timestamp: Date;
}

@Injectable()
export class MetricsService {
  private metrics: TriageMetric[] = [];
  private requestCountWindow = 60000; // 60 secondes

  recordTriageMetric(metric: TriageMetric): void {
    this.metrics.push(metric);
    // Garder seulement les 1000 derniers
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }
  }

  /**
   * Compte les requêtes dans les N dernières millisecondes
   */
  getRequestCount(windowMs: number = this.requestCountWindow): number {
    const now = Date.now();
    return this.metrics.filter(m => now - m.timestamp.getTime() <= windowMs)
      .length;
  }

  /**
   * Retourne les métriques brutes (pour monitoring)
   */
  getMetrics(): TriageMetric[] {
    return this.metrics;
  }

  /**
   * Retourne des stats agrégées
   */
  getStats(): {
    totalRequests: number;
    avgLatencyMs: number;
    mlRequests: number;
    heuristicRequests: number;
    requestsLast60s: number;
  } {
    const now = Date.now();
    const last60s = this.metrics.filter(
      m => now - m.timestamp.getTime() <= 60000,
    );
    const avgLatency =
      this.metrics.length > 0
        ? this.metrics.reduce((sum, m) => sum + m.latency, 0) /
          this.metrics.length
        : 0;

    return {
      totalRequests: this.metrics.length,
      avgLatencyMs: Math.round(avgLatency),
      mlRequests: this.metrics.filter(m => m.method === 'ML').length,
      heuristicRequests: this.metrics.filter(m => m.method === 'HEURISTIC')
        .length,
      requestsLast60s: last60s.length,
    };
  }
}
