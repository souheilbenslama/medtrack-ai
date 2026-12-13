import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CalendarEvent } from '../database/entities/calendar-event.entity'
import { CreateCalendarEventDto } from './dto/create-calendar-event.dto'
import { UpdateCalendarEventDto } from './dto/update-calendar-event.dto'

@Injectable()
export class CalendarService {
  constructor(
    @InjectRepository(CalendarEvent)
    private repo: Repository<CalendarEvent>,
  ) {}

  findAll(userId: string) {
    return this.repo.find({ where: { userId }, order: { date: 'ASC' } })
  }

  create(userId: string, dto: CreateCalendarEventDto) {
    const event = this.repo.create({ ...dto, userId })
    return this.repo.save(event)
  }

  async update(userId: string, id: string, dto: UpdateCalendarEventDto) {
    const event = await this.repo.findOne({ where: { id, userId } })
    if (!event) throw new NotFoundException('Calendar event not found')
    Object.assign(event, dto)
    return this.repo.save(event)
  }

  async remove(userId: string, id: string) {
    await this.repo.delete({ id, userId })
    return { success: true }
  }
}
