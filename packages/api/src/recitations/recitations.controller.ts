import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { RecitationsService } from './recitations.service'
import { CreateRecitationDto } from './dto/create-recitation.dto'
import { EvaluateRecitationDto } from './dto/evaluate-recitation.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'

@ApiTags('recitations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('recitations')
export class RecitationsController {
  constructor(private readonly recitationsService: RecitationsService) {}

  @Post()
  create(@Body() dto: CreateRecitationDto, @CurrentUser() user: User) {
    return this.recitationsService.create(dto, user.id)
  }

  @Post('evaluate')
  evaluate(@Body() dto: EvaluateRecitationDto) {
    return this.recitationsService.evaluateRecitation(dto.materialContent, dto.transcript)
  }

  @Get()
  findAll(
    @CurrentUser() user: User,
    @Query('materialId') materialId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    if (materialId) return this.recitationsService.findByMaterial(materialId, user.id)
    if (subjectId) return this.recitationsService.findBySubject(subjectId, user.id)
    return []
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.recitationsService.findOne(id)
  }
}
