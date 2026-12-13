import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { promises as fs, createReadStream } from 'fs'
import * as path from 'path'
import { Material } from '../database/entities/material.entity'
import { Subject } from '../database/entities/subject.entity'
import { SrsCard } from '../database/entities/srs-card.entity'
import { CreateMaterialDto } from './dto/create-material.dto'
import { UpdateMaterialDto } from './dto/update-material.dto'

const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || './uploads')

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(Material)
    private readonly materialRepo: Repository<Material>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    @InjectRepository(SrsCard)
    private readonly srsCardRepo: Repository<SrsCard>,
  ) {}

  static uploadRoot() {
    return UPLOAD_ROOT
  }

  async create(subjectId: string, dto: CreateMaterialDto): Promise<Material> {
    const subject = await this.subjectRepo.findOne({ where: { id: subjectId } })
    if (!subject) throw new NotFoundException('Subject not found')

    const material = this.materialRepo.create({
      subjectId,
      title: dto.title,
      content: dto.content,
      status: 'ready',
      pdfPath: dto.pdfPath ?? null,
      pdfName: dto.pdfName ?? null,
      pdfBytes: dto.pdfBytes ?? null,
    })
    const saved = await this.materialRepo.save(material)

    await this.createSrsCards(subjectId, dto.title, dto.content)

    return saved
  }

  async findBySubject(subjectId: string): Promise<Material[]> {
    return this.materialRepo.find({
      where: { subjectId },
      order: { createdAt: 'DESC' },
    })
  }

  async findOne(id: string): Promise<Material> {
    const material = await this.materialRepo.findOne({ where: { id } })
    if (!material) throw new NotFoundException('Material not found')
    return material
  }

  async findOneForUser(id: string, userId: string): Promise<Material> {
    const material = await this.materialRepo
      .createQueryBuilder('m')
      .innerJoin('m.subject', 's')
      .innerJoin('s.course', 'c')
      .where('m.id = :id', { id })
      .andWhere('c.userId = :userId', { userId })
      .getOne()
    if (!material) throw new NotFoundException('Material not found')
    return material
  }

  async update(id: string, dto: UpdateMaterialDto): Promise<Material> {
    const material = await this.findOne(id)
    if (dto.title !== undefined) material.title = dto.title
    if (dto.content !== undefined) material.content = dto.content
    return this.materialRepo.save(material)
  }

  async delete(id: string): Promise<void> {
    const material = await this.findOne(id)
    if (material.pdfPath) {
      const abs = this.resolvePdf(material.pdfPath)
      if (abs) await fs.unlink(abs).catch(() => undefined)
    }
    await this.materialRepo.remove(material)
  }

  /**
   * Resolve a stored pdfPath to an absolute path inside UPLOAD_ROOT.
   * Returns null if the path tries to escape the upload root.
   */
  resolvePdf(pdfPath: string): string | null {
    const abs = path.resolve(UPLOAD_ROOT, pdfPath)
    if (!abs.startsWith(UPLOAD_ROOT + path.sep) && abs !== UPLOAD_ROOT) return null
    return abs
  }

  async openPdfStream(material: Material) {
    if (!material.pdfPath) throw new NotFoundException('No PDF stored for this material')
    const abs = this.resolvePdf(material.pdfPath)
    if (!abs) throw new ForbiddenException('Invalid path')
    await fs.access(abs).catch(() => { throw new NotFoundException('PDF file missing on disk') })
    return createReadStream(abs)
  }

  private async createSrsCards(subjectId: string, title: string, content: string): Promise<void> {
    const paragraphs = content
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 30)
      .slice(0, 10)

    const tomorrow = new Date(Date.now() + 86400000)

    for (const paragraph of paragraphs) {
      const topic = paragraph.substring(0, 100).replace(/\n/g, ' ')
      const card = this.srsCardRepo.create({
        subjectId,
        topic: `[${title}] ${topic}`,
        easinessFactor: 2.5,
        intervalDays: 1,
        nextReviewDate: tomorrow,
        repetitions: 0,
      })
      await this.srsCardRepo.save(card)
    }
  }
}
