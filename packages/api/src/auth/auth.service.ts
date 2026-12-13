import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, Not, IsNull } from 'typeorm'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import * as crypto from 'crypto'
import { User } from '../database/entities/user.entity'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.userRepo.findOne({ where: { email: dto.email } })
    if (existing) throw new ConflictException('Email already in use')

    const passwordHash = await bcrypt.hash(dto.password, 10)
    const user = this.userRepo.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
      school: dto.school,
      timezone: dto.timezone || 'UTC',
    })
    await this.userRepo.save(user)
    return this.generateTokens(user)
  }

  async login(dto: LoginDto) {
    const user = await this.userRepo.findOne({ where: { email: dto.email } })
    if (!user) throw new UnauthorizedException('Invalid credentials')

    const valid = await bcrypt.compare(dto.password, user.passwordHash)
    if (!valid) throw new UnauthorizedException('Invalid credentials')

    return this.generateTokens(user)
  }

  async refreshAccessToken(rawToken: string) {
    const usersWithToken = await this.userRepo.find({
      where: { refreshToken: Not(IsNull()) },
    })

    let matchedUser: User | null = null
    for (const user of usersWithToken) {
      const match = await bcrypt.compare(rawToken, user.refreshToken!)
      if (match) {
        matchedUser = user
        break
      }
    }

    if (!matchedUser) throw new UnauthorizedException('Invalid refresh token')

    return this.generateTokens(matchedUser)
  }

  async logout(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } })
    if (!user) throw new UnauthorizedException()
    user.refreshToken = null
    await this.userRepo.save(user)
  }

  async findOrCreateGoogleUser(email: string, name: string) {
    let user = await this.userRepo.findOne({ where: { email } })
    if (!user) {
      const randomPassword = crypto.randomBytes(16).toString('hex')
      const passwordHash = await bcrypt.hash(randomPassword, 10)
      user = this.userRepo.create({
        email,
        passwordHash,
        name,
        timezone: 'UTC',
      })
      await this.userRepo.save(user)
    }
    return this.generateTokens(user)
  }


  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } })
    if (!user) throw new UnauthorizedException()
    const { passwordHash, refreshToken, ...profile } = user
    return profile
  }

  private async generateTokens(user: User) {
    const payload = { sub: user.id, email: user.email }
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    })

    const rawRefreshToken = crypto.randomBytes(40).toString('hex')
    const hashedRefreshToken = await bcrypt.hash(rawRefreshToken, 10)

    user.refreshToken = hashedRefreshToken
    await this.userRepo.save(user)

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        school: user.school,
        timezone: user.timezone,
        examType: user.examType,
      },
    }
  }
}
