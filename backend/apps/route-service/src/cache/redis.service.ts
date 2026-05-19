import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;
  private readonly logger = new Logger(RedisService.name);

  onModuleInit() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
    });
    this.client.on('error', err =>
      this.logger.warn(`Redis non disponible : ${err.message}`)
    );
  }

  onModuleDestroy() {
    this.client.quit();
  }

  async get(key: string): Promise<string | null> {
    try { return await this.client.get(key); }
    catch { return null; } // Redis down → retourne null silencieusement
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    try { await this.client.set(key, value, 'EX', ttlSeconds); }
    catch { /* Redis down → on continue sans cache */ }
  }
}