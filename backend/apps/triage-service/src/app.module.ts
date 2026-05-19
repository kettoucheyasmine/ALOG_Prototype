import { Module } from '@nestjs/common';
import { TriageModule } from './triage/triage.module';
import { MetricsModule } from './metrics/metrics.module';

@Module({
  imports: [TriageModule, MetricsModule],
})
export class AppModule {}
