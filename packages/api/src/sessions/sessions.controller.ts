import { Controller, Get, Post, Delete, Body, Param, UseGuards, Query } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { SessionsService } from './sessions.service'
import { CreateSessionDto, SubmitAnswerDto } from './dto/create-session.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'

@ApiTags('sessions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  create(@Body() dto: CreateSessionDto, @CurrentUser() user: User) {
    return this.sessionsService.createSession(dto, user.id)
  }

  @Get()
  findAll(@CurrentUser() user: User, @Query('subjectId') subjectId?: string) {
    return this.sessionsService.getUserSessions(user.id, subjectId)
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.sessionsService.getSession(id)
  }

  @Post(':id/answer')
  submitAnswer(@Param('id') sessionId: string, @Body() dto: SubmitAnswerDto) {
    return this.sessionsService.submitAnswer(sessionId, dto)
  }

  @Post(':id/complete')
  complete(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sessionsService.completeSession(id, user.id)
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sessionsService.deleteSession(id, user.id)
  }

  @Post(':id/retake')
  retake(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sessionsService.retakeSession(id, user.id)
  }
}
