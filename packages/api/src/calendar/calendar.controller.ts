import {
  Controller, Get, Post, Patch, Delete, Body, Param, UseGuards,
} from '@nestjs/common'
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger'
import { CalendarService } from './calendar.service'
import { CreateCalendarEventDto } from './dto/create-calendar-event.dto'
import { UpdateCalendarEventDto } from './dto/update-calendar-event.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'

@ApiTags('calendar')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get('events')
  findAll(@CurrentUser() user: User) {
    return this.calendarService.findAll(user.id)
  }

  @Post('events')
  create(@CurrentUser() user: User, @Body() dto: CreateCalendarEventDto) {
    return this.calendarService.create(user.id, dto)
  }

  @Patch('events/:id')
  update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.calendarService.update(user.id, id, dto)
  }

  @Delete('events/:id')
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    return this.calendarService.remove(user.id, id)
  }
}
