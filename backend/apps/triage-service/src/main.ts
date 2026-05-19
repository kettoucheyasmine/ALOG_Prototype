import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS
  app.enableCors();

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('🏥 Triage Predictor Service')
    .setDescription(
      'Service de triage prédictif - Démontre le Compromis 7 (Précision vs Rapidité)',
    )
    .setVersion('1.0.0')
    .addTag(
      'Triage',
      'Prédiction du niveau de triage CCMU avec bascule ML↔heuristique',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  await app.listen(3001, '0.0.0.0');  
  console.log(`
    🏥 Triage Predictor Service
    Port: 3001
    Docs: http://localhost:3001/api
    `);

}

bootstrap();
