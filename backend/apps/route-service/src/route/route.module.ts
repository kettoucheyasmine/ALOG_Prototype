// route/route.module.ts

import { Module }                from '@nestjs/common';
import { RouteController }       from './route.controller';
import { RouteService }          from './route.service';
import { RoutingEngine }         from '../route/routing.engine';
import { HospitalService }       from '../hospital/hospital.service';
import { RedisService }          from '../cache/redis.service';
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service';

@Module({
  controllers: [RouteController],
  providers: [
    RouteService,       // couche Application
    RoutingEngine,      // couche Domaine
    HospitalService,    // couche Domaine — données
    RedisService,       // couche Infrastructure
    CircuitBreakerService, // couche Infrastructure
  ],
})
export class RouteModule {}