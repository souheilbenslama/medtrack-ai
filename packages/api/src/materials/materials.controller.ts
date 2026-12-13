import {
  Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Res,
  UseInterceptors, UploadedFile, BadRequestException, HttpCode, HttpStatus,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger'
import type { Response } from 'express'
import { promises as fs } from 'fs'
import * as path from 'path'
import { randomUUID } from 'crypto'
import { MaterialsService } from './materials.service'
import { CreateMaterialDto } from './dto/create-material.dto'
import { UpdateMaterialDto } from './dto/update-material.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../common/decorators'
import { User } from '../database/entities/user.entity'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require('pdf-parse')

@ApiTags('materials')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  @Get('subjects/:subjectId/materials')
  findBySubject(@Param('subjectId') subjectId: string) {
    return this.materialsService.findBySubject(subjectId)
  }

  @Post('subjects/:subjectId/materials')
  create(@Param('subjectId') subjectId: string, @Body() dto: CreateMaterialDto) {
    return this.materialsService.create(subjectId, dto)
  }

  @Get('materials/:id')
  findOne(@Param('id') id: string) {
    return this.materialsService.findOne(id)
  }

  @Patch('materials/:id')
  update(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return this.materialsService.update(id, dto)
  }

  @Delete('materials/:id')
  delete(@Param('id') id: string) {
    return this.materialsService.delete(id)
  }

  @Get('materials/:id/pdf')
  async downloadPdf(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ) {
    const material = await this.materialsService.findOneForUser(id, user.id)
    const stream = await this.materialsService.openPdfStream(material)
    res.setHeader('Content-Type', 'application/pdf')
    if (material.pdfName) {
      const safeName = material.pdfName.replace(/[^\w\-. ]+/g, '_')
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`)
    }
    stream.pipe(res)
  }

  @Post('materials/extract-pdf')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { pdf: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('pdf', {
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype === 'application/pdf' || file.originalname?.toLowerCase().endsWith('.pdf')) {
        cb(null, true)
      } else {
        cb(new BadRequestException(`Unsupported file type: ${file.mimetype}`), false)
      }
    },
  }))
  async extractPdf(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ): Promise<{ text: string; pdfPath: string; pdfName: string; pdfBytes: number }> {
    if (!file) throw new BadRequestException('PDF file is required')
    let text: string
    try {
      const result = await pdfParse(file.buffer)
      text = (result?.text || '').trim()
      if (!text) throw new BadRequestException('No readable text found in PDF')
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err
      throw new BadRequestException(err?.message || 'Failed to read PDF')
    }

    const uploadRoot = MaterialsService.uploadRoot()
    const userDir = path.join(uploadRoot, user.id)
    await fs.mkdir(userDir, { recursive: true })

    const fileId = randomUUID()
    const relPath = path.join(user.id, `${fileId}.pdf`)
    const absPath = path.join(uploadRoot, relPath)
    await fs.writeFile(absPath, file.buffer)

    return {
      text,
      pdfPath: relPath.split(path.sep).join('/'),
      pdfName: file.originalname || 'document.pdf',
      pdfBytes: file.size,
    }
  }
}
