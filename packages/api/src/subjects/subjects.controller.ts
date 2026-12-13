import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { SubjectsService } from './subjects.service'
import { CreateSubjectDto, UpdateSubjectDto } from './dto/create-subject.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'

@ApiTags('subjects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class SubjectsController {
  constructor(private readonly subjectsService: SubjectsService) {}

  @Get('courses/:courseId/subjects')
  findByCourse(@Param('courseId') courseId: string, @CurrentUser() user: User) {
    return this.subjectsService.findByCourse(courseId, user.id)
  }

  @Get('subjects/:id')
  findOne(@Param('id') id: string) {
    return this.subjectsService.findOne(id)
  }

  @Post('courses/:courseId/subjects')
  create(
    @Param('courseId') courseId: string,
    @Body() dto: CreateSubjectDto,
    @CurrentUser() user: User,
  ) {
    return this.subjectsService.create(courseId, dto, user.id)
  }

  @Patch('subjects/:id')
  update(@Param('id') id: string, @Body() dto: UpdateSubjectDto) {
    return this.subjectsService.update(id, dto)
  }

  @Delete('subjects/:id')
  delete(@Param('id') id: string) {
    return this.subjectsService.delete(id)
  }
}
