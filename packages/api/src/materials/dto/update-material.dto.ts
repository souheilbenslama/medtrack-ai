import { IsString, IsOptional, IsNotEmpty } from 'class-validator'
import { ApiPropertyOptional } from '@nestjs/swagger'

export class UpdateMaterialDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  content?: string
}
