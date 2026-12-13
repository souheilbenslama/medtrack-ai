import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CalendarService } from './calendar.service'
import { CalendarController } from './calendar.controller'
import { CalendarEvent } from '../database/entities/calendar-event.entity'

@Module({
  imports: [TypeOrmModule.forFeature([CalendarEvent])],
  controllers: [CalendarController],
  providers: [CalendarService],
})
export class CalendarModule {}
