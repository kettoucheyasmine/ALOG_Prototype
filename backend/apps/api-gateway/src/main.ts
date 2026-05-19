import { NestFactory } from '@nestjs/core';
import { ApiGatewayModule } from './api-gateway.module'; // ← updated

async function bootstrap() {
  const app = await NestFactory.create(ApiGatewayModule);
  app.enableCors();
  app.setGlobalPrefix('api');
  await app.listen(3003);
}
bootstrap();