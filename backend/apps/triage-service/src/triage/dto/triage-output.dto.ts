import { ApiProperty } from '@nestjs/swagger';

export class TriageMetadataDto {
  @ApiProperty({
    description: 'Latence en millisecondes',
    example: 750,
  })
  latency_ms: number;

  @ApiProperty({
    description: 'Méthode de triage utilisée',
    enum: ['ML', 'HEURISTIC'],
    example: 'ML',
  })
  method_used: 'ML' | 'HEURISTIC';

  @ApiProperty({
    description: 'Nombre de requêtes dans les 60 dernières secondes',
    example: 5,
  })
  request_count_60s: number;
}

export class TriageOutputDto {
  @ApiProperty({
    description: 'Niveau de CCMU (1=très urgent à 5=peu urgent)',
    enum: [1, 2, 3, 4, 5],
    example: 2,
  })
  ccmu: number;

  @ApiProperty({
    description: 'Type de véhicule recommandé',
    example: 'SMUR',
  })
  vehicle: string;

  @ApiProperty({
    description: 'Spécialités hospitalières requises',
    example: ['Urgences', 'Chirurgie'],
    isArray: true,
  })
  specialty: string[];

  @ApiProperty({
    description: "Adresse de l'intervention",
    example: '12 Rue de la Paix, Paris',
    required: false,
  })
  adresse?: string;

  @ApiProperty({
    description: 'Métadonnées de traitement',
    type: TriageMetadataDto,
  })
  _metadata: TriageMetadataDto;
}
