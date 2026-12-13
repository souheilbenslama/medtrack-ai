import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { randomUUID } from 'crypto'
import { Subject } from '../database/entities/subject.entity'
import { Material } from '../database/entities/material.entity'
import { Course } from '../database/entities/course.entity'
import { AiService } from '../ai/ai.service'
import { SimulationStore } from './simulation-store'
import { CaseSimulation } from '@medtrack/shared'

@Injectable()
export class SimulationsService {
  constructor(
    @InjectRepository(Subject) private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(Material) private readonly materialRepo: Repository<Material>,
    @InjectRepository(Course) private readonly courseRepo: Repository<Course>,
    private readonly aiService: AiService,
    private readonly simulationStore: SimulationStore,
  ) {}

  private storeAndRedact(fullCase: CaseSimulation): CaseSimulation {
    const id = randomUUID()
    this.simulationStore.save(id, fullCase)
    const { correctDiagnosis, differentialDiagnoses, keyTeachingPoints, ...redacted } = fullCase
    return { ...redacted, simulationId: id }
  }

  async generateFromSubject(subjectId: string, userId: string) {
    const subject = await this.subjectRepo.findOne({ where: { id: subjectId } })
    if (!subject) throw new NotFoundException('Subject not found')

    const materials = await this.materialRepo.find({ where: { subjectId } })
    const content = materials.map((m) => `${m.title}\n${m.content}`).join('\n\n')

    const fullCase = await this.aiService.generateCaseSimulation(subject.name, content)
    return this.storeAndRedact(fullCase)
  }

  async generateFromCourse(courseId: string, userId: string) {
    const course = await this.courseRepo.findOne({
      where: { id: courseId, userId },
      relations: ['subjects'],
    })
    if (!course) throw new NotFoundException('Course not found')

    const subjects = course.subjects || []
    const topic = subjects.length > 0
      ? subjects[Math.floor(Math.random() * subjects.length)].name
      : course.name

    const materials = subjects.length > 0
      ? await this.materialRepo.find({ where: { subjectId: subjects[0].id } })
      : []

    const content = materials.map((m) => `${m.title}\n${m.content}`).join('\n\n')
    const fullCase = await this.aiService.generateCaseSimulation(topic, content)
    return this.storeAndRedact(fullCase)
  }

  async generateFromText(topic: string, content: string) {
    const fullCase = await this.aiService.generateCaseSimulation(topic || 'General Medicine', content)
    return this.storeAndRedact(fullCase)
  }

  async evaluate(simulationId: string, studentDiagnosis: string, studentReasoning: string) {
    const fullCase = this.simulationStore.get(simulationId)
    if (!fullCase) throw new NotFoundException('Simulation not found or already evaluated')

    const evaluation = await this.aiService.evaluateDiagnosis(fullCase, studentDiagnosis, studentReasoning)

    // Clear the store so the answer cannot be replayed
    this.simulationStore.clear(simulationId)

    // Reveal the answer fields alongside the evaluation
    return {
      ...evaluation,
      correctDiagnosis: fullCase.correctDiagnosis,
      differentialDiagnoses: fullCase.differentialDiagnoses,
      keyTeachingPoints: fullCase.keyTeachingPoints,
    }
  }
}
