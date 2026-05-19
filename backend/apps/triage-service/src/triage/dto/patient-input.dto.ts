import { IsBoolean, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PatientInputDto {
  @ApiProperty({
    description: 'Patient conscient ?',
    example: true,
  })
  @IsBoolean()
  conscious: boolean;

  @ApiProperty({
    description: 'Fréquence cardiaque (bpm)',
    example: 85,
    minimum: 0,
    maximum: 200,
  })
  @IsNumber()
  @Min(0)
  @Max(200)
  heartRate: number;

  @ApiProperty({
    description: 'Fréquence respiratoire (bpm)',
    example: 16,
    minimum: 0,
    maximum: 60,
  })
  @IsNumber()
  @Min(0)
  @Max(60)
  breathingRate: number;

  @ApiProperty({
    description: 'Intensité de la douleur (0-10)',
    example: 5,
    minimum: 0,
    maximum: 10,
  })
  @IsNumber()
  @Min(0)
  @Max(10)
  pain: number;

  @ApiProperty({
    description: 'Température corporelle (°C)',
    example: 37.5,
    minimum: 35,
    maximum: 42,
  })
  @IsNumber()
  @Min(35)
  @Max(42)
  temperature: number;
}
