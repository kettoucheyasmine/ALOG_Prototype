import { NestFactory }     from '@nestjs/core';
import { ValidationPipe }  from '@nestjs/common';
import { RouteServiceModule }       from './route-service.module';

async function bootstrap() {
  const app = await NestFactory.create(RouteServiceModule);

  // ── CORS ──
  // Autorise le frontend React (3000) et un futur API Gateway
  app.enableCors({
    origin: [
      'http://localhost:3000',   // frontend React
      'http://localhost:3003',   // API Gateway local (Kong, etc.)
    ],
    methods: ['GET', 'POST'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',           // JWT — prêt pour l'API Gateway
      'X-Request-ID',            // traçabilité distribuée
    ],
  });

  // ── Validation globale des DTOs ──
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,       // supprime les champs non déclarés dans le DTO
    forbidNonWhitelisted: true, // erreur si champ inconnu envoyé
    transform: true,       // convertit automatiquement les types (string → number)
  }));

  await app.listen(3002, '0.0.0.0');
  console.log('Route Calculator démarré sur http://localhost:3002');
  console.log('Endpoint : POST http://localhost:3002/api/route/calculate');
}
bootstrap();