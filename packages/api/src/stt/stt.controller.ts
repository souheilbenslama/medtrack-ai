import {
  Controller, Post, UseGuards, UseInterceptors,
  UploadedFile, Query, HttpCode, HttpStatus,
  BadRequestException,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { SttService } from './stt.service'
import { TranscribeQueryDto } from './dto/transcribe.dto'

@ApiTags('stt')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transcribe')
export class SttController {
  constructor(private readonly sttService: SttService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { audio: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('audio', {
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mp4', 'video/webm']
      if (allowed.includes(file.mimetype) || file.mimetype.startsWith('audio/')) {
        cb(null, true)
      } else {
        cb(new BadRequestException(`Unsupported audio format: ${file.mimetype}`), false)
      }
    },
  }))
  async transcribe(
    @UploadedFile() file: Express.Multer.File,
    @Query() query: TranscribeQueryDto,
  ): Promise<{ transcript: string }> {
    if (!file) throw new BadRequestException('Audio file is required')

    const language = query.language ?? 'fr-FR'
    const transcript = await this.sttService.transcribe(file.buffer, language)
    return { transcript }
  }
}
