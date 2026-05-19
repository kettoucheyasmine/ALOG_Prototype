// main.ts

import { NestFactory }     from '@nestjs/core';
import { ValidationPipe }  from '@nestjs/common';
import { AppModule }       from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // ── Préfixe global /api ──
  // Tous les endpoints deviennent /api/route/calculate
  // Compatible API Gateway (Nginx, Kong, AWS API GW)
  app.setGlobalPrefix('api');

  // ── CORS ──
  // Autorise le frontend React (3000) et un futur API Gateway
  app.enableCors({
    origin: [
      'http://localhost:5173',   // frontend React
      'http://localhost:3000',   // API Gateway local (Kong, etc.)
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

  await app.listen(3002);
  console.log('Route Calculator démarré sur http://localhost:3002');
  console.log('Endpoint : POST http://localhost:3002/api/route/calculate');
}
bootstrap();