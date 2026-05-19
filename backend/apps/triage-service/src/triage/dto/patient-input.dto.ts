import { IsBoolean, IsNumber, Min, Max, IsOptional, IsString, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PatientInputDto {
  @ApiProperty({ description: 'Adresse complète', example: '' })
  @IsString()
  @IsOptional()
  adresse?: string;

  @ApiProperty({ description: "Type de lieu (Domicile, Voie publique, ...)", example: '' })
  @IsString()
  @IsOptional()
  typeLieu?: string;

  @ApiProperty({ description: "Précisions d'accès", example: '' })
  @IsString()
  @IsOptional()
  acces?: string;

  @ApiProperty({ description: 'Risques environnementaux', example: [], isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  risques?: string[];

  @ApiProperty({ description: 'Motif principal', example: '' })
  @IsString()
  @IsOptional()
  motif?: string;

  @ApiProperty({ description: 'Niveau de conscience (alerte|confus|inconscient)', example: '' })
  @IsString()
  conscience: string;

  @ApiProperty({ description: 'Respiration perçue (normale|rapide|lente|absente)', example: '' })
  @IsString()
  respiration: string;

  @ApiProperty({ description: 'Localisation de la douleur', example: '' })
  @IsString()
  @IsOptional()
  douleurLoc?: string;

  @ApiProperty({ description: 'Intensité de la douleur (0-10)', example: 5 })
  @IsNumber()
  @Min(0)
  @Max(10)
  douleurIntensity: number;

  @ApiProperty({ description: "Victime capable d'évaluer la douleur ? (true = oui)", example: true })
  @IsBoolean()
  douleurEval: boolean;

  @ApiProperty({ description: 'Saignement (non|modere|massif)', example: '' })
  @IsString()
  @IsOptional()
  saignement?: string;

  @ApiProperty({ description: 'Tranche d\'âge', example: '' })
  @IsString()
  @IsOptional()
  ageGroupe?: string;

  @ApiProperty({ description: "Évolution (stable|aggrave|fluctuant|ameliore)", example: '' })
  @IsString()
  evolution: string;

  @ApiProperty({ description: 'Notes complémentaires', example: '' })
  @IsString()
  @IsOptional()
  notes?: string;
}
