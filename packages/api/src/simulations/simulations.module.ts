import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { SimulationsService } from './simulations.service'
import { SimulationsController } from './simulations.controller'
import { SimulationStore } from './simulation-store'
import { Subject } from '../database/entities/subject.entity'
import { Material } from '../database/entities/material.entity'
import { Course } from '../database/entities/course.entity'
import { AiModule } from '../ai/ai.module'

@Module({
  imports: [TypeOrmModule.forFeature([Subject, Material, Course]), AiModule],
  controllers: [SimulationsController],
  providers: [SimulationsService, SimulationStore],
})
export class SimulationsModule {}
