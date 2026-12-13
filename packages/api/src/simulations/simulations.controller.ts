import { Controller, Post, Body, UseGuards, Param } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { SimulationsService } from './simulations.service'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'

@ApiTags('simulations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('simulations')
export class SimulationsController {
  constructor(private readonly simulationsService: SimulationsService) {}

  @Post('generate/subject/:subjectId')
  generateFromSubject(@Param('subjectId') subjectId: string, @CurrentUser() user: User) {
    return this.simulationsService.generateFromSubject(subjectId, user.id)
  }

  @Post('generate/course/:courseId')
  generateFromCourse(@Param('courseId') courseId: string, @CurrentUser() user: User) {
    return this.simulationsService.generateFromCourse(courseId, user.id)
  }

  @Post('generate/text')
  generateFromText(@Body() body: { topic: string; content: string }) {
    return this.simulationsService.generateFromText(body.topic, body.content)
  }

  @Post('evaluate')
  evaluate(@Body() body: { simulationId: string; studentDiagnosis: string; studentReasoning: string }) {
    return this.simulationsService.evaluate(body.simulationId, body.studentDiagnosis, body.studentReasoning)
  }
}
