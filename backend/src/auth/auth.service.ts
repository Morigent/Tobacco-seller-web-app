import {
  BadRequestException,
  Body,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { RedisService } from '../redis/redis.service';
import { PublicUser, UserRecord, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { CachedSession, JwtPayload } from './jwt-auth.guard';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService
  ) {}

  async login(dto: LoginDto): Promise<{
    accessToken: string;
    expiresIn: number;
    user: PublicUser;
  }> {
    const normalizedKey = dto.identifier.trim().toLowerCase();
    const lookupCacheKey = `auth:user-lookup:${normalizedKey}`;

    let cachedUser: PublicUser | null = null;
    try {
      cachedUser = await this.redisService.getJson<PublicUser>(lookupCacheKey);
    } catch {
      throw new ServiceUnavailableException(
        'Gagal terhubung ke Redis cache. Pastikan server Redis berjalan.'
      );
    }

    let user: UserRecord | null = cachedUser ? (this.usersService.findById(cachedUser.id) ?? null) : null;
    if (!user) {
      user = this.usersService.findByIdentifier(dto.identifier) ?? null;
      if (!user) {
        throw new UnauthorizedException('Akun tidak ditemukan atau kata sandi salah.');
      }
      await this.redisService.setJson(lookupCacheKey, this.usersService.toPublicUser(user), 300);
    }

    if (!user.active) {
      throw new UnauthorizedException('Akun tidak aktif.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Akun tidak ditemukan atau kata sandi salah.');
    }

    const baseTtl = Number(this.configService.get<string>('JWT_EXPIRES_IN', '86400'));
    const expiresIn = dto.rememberMe ? Math.max(baseTtl, 604800) : baseTtl;
    const jti = randomUUID();
    const publicUser = this.usersService.toPublicUser(user);

    const payload: JwtPayload = {
      sub: publicUser.id,
      jti,
      role: publicUser.role,
      identifier: publicUser.identifier,
      name: publicUser.name,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn,
    });

    const session: CachedSession = {
      jti,
      user: publicUser,
      issuedAt: new Date().toISOString(),
    };

    await this.redisService.setJson(`auth:session:${jti}`, session, expiresIn);
    await this.redisService.sAdd(`auth:user-sessions:${publicUser.id}`, jti);

    return {
      accessToken,
      expiresIn,
      user: publicUser,
    };
  }

  async logout(jti: string): Promise<{ message: string }> {
    await this.redisService.del(`auth:session:${jti}`);
    return { message: 'Berhasil keluar dan menghapus sesi dari Redis.' };
  }

  async logoutAll(userId: string): Promise<{ message: string; revoked: number }> {
    const jtis = await this.redisService.sMembers(`auth:user-sessions:${userId}`);
    await Promise.all(jtis.map((jti) => this.redisService.del(`auth:session:${jti}`)));
    await this.redisService.del(`auth:user-sessions:${userId}`);
    return { message: 'Semua sesi pengguna telah dicabut.', revoked: jtis.length };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    try {
      const updated = this.usersService.changePassword(userId, currentPassword, newPassword);
      await this.redisService.del(`auth:user-lookup:${updated.identifier.toLowerCase()}`);
      return { user: updated };
    } catch (err) {
      if (err instanceof BadRequestException || err instanceof Error) {
        throw err;
      }
      throw new BadRequestException('Gagal mengubah kata sandi.');
    }
  }
}
