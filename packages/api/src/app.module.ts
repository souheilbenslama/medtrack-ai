import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ServeStaticModule } from '@nestjs/serve-static'
import { BullModule } from '@nestjs/bull'
import { join } from 'path'
import { AuthModule } from './auth/auth.module'
import { CoursesModule } from './courses/courses.module'
import { SubjectsModule } from './subjects/subjects.module'
import { MaterialsModule } from './materials/materials.module'
import { SessionsModule } from './sessions/sessions.module'
import { AnalyticsModule } from './analytics/analytics.module'
import { SrsModule } from './srs/srs.module'
import { AiModule } from './ai/ai.module'
import { RecitationsModule } from './recitations/recitations.module'
import { CalendarModule } from './calendar/calendar.module'
import { SimulationsModule } from './simulations/simulations.module'
import { CalendarEvent } from './database/entities/calendar-event.entity'
import { SttModule } from './stt/stt.module'
import { User } from './database/entities/user.entity'
import { Course } from './database/entities/course.entity'
import { Subject } from './database/entities/subject.entity'
import { Material } from './database/entities/material.entity'
import { SrsCard } from './database/entities/srs-card.entity'
import { Session } from './database/entities/session.entity'
import { SessionQuestion } from './database/entities/session-question.entity'
import { RetentionScore } from './database/entities/retention-score.entity'
import { Recitation } from './database/entities/recitation.entity'

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', '..', '..', 'apps', 'web', 'dist'),
      exclude: ['/api/(.*)'],
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get('DATABASE_URL'),
        entities: [User, Course, Subject, Material, SrsCard, Session, SessionQuestion, RetentionScore, Recitation, CalendarEvent],
        synchronize: true,
        ssl: config.get('DATABASE_URL')?.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
        logging: false,
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    CoursesModule,
    SubjectsModule,
    MaterialsModule,
    SessionsModule,
    AnalyticsModule,
    SrsModule,
    AiModule,
    RecitationsModule,
    CalendarModule,
    SimulationsModule,
    SttModule,
  ],
})
export class AppModule { }
