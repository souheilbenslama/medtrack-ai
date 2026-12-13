import { IsString, IsNotEmpty, IsOptional, IsInt } from 'class-validator'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class CreateMaterialDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pdfPath?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  pdfName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  pdfBytes?: number
}
