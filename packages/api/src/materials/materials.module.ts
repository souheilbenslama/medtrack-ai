import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MaterialsService } from './materials.service'
import { MaterialsController } from './materials.controller'
import { Material } from '../database/entities/material.entity'
import { Subject } from '../database/entities/subject.entity'
import { SrsCard } from '../database/entities/srs-card.entity'

@Module({
  imports: [TypeOrmModule.forFeature([Material, Subject, SrsCard])],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
