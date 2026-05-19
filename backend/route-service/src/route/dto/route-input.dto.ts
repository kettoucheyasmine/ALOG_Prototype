import { IsString, IsArray, IsNumber, IsIn } from 'class-validator';

export class RouteInputDto {
  @IsString()
  patientAddress: string;

  @IsArray()
  @IsString({ each: true })
  requiredSpecialties: string[];

  @IsNumber()
  ccmu: number;

  @IsString()
  vehicleType: string;
}