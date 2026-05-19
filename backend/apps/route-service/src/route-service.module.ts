import { Module } from '@nestjs/common';
import { RouteServiceController } from './route-service.controller';
import { RouteServiceService } from './route-service.service';
import { RouteModule } from './route/route.module';

@Module({
  imports: [RouteModule],
  controllers: [RouteServiceController],
  providers: [RouteServiceService],
})
export class RouteServiceModule {}
