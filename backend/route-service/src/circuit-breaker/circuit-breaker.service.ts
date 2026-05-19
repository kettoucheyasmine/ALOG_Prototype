import { Injectable, Logger } from '@nestjs/common';

type State = 'CLOSED' | 'OPEN';

@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger(CircuitBreakerService.name);
  private failures = 0;
  private state: State = 'CLOSED';
  private readonly threshold = 3;    // 3 échecs → ouverture
  private readonly resetDelay = 30_000; // 30s avant retry

  async call<T>(fn: () => Promise<T>): Promise<T | null> {
  if (this.state === 'OPEN') {
    this.logger.warn('Circuit OUVERT — appel bloqué, fallback cache');
    return null;
  }

  let timeoutHandle: NodeJS.Timeout;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error('timeout'));
    }, 2000);
  });

  try {
    const result = await Promise.race([fn(), timeoutPromise]);
    clearTimeout(timeoutHandle!);   // ← annule le timer si succès
    this.failures = 0;
    return result;
  }  catch (err: unknown) {
  clearTimeout(timeoutHandle!);
  this.failures++;
  
  const message = err instanceof Error ? err.message : 'erreur inconnue';
  this.logger.warn(`Échec API externe (${this.failures}/${this.threshold}) — ${message}`);
  
  if (this.failures >= this.threshold) {
    this.state = 'OPEN';
    this.logger.error('Circuit OUVERT après 3 échecs');
    setTimeout(() => {
      this.state = 'CLOSED';
      this.failures = 0;
      this.logger.log('Circuit FERMÉ — retry autorisé');
    }, this.resetDelay);
  }
  return null;
}
}

  isOpen(): boolean {
    return this.state === 'OPEN';
  }
}