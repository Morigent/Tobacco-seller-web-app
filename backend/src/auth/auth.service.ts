import {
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

    let user: UserRecord | null = null;
    try {
      user = await this.redisService.getJson<UserRecord>(lookupCacheKey);
    } catch {
      throw new ServiceUnavailableException(
        'Gagal terhubung ke Redis cache. Pastikan server Redis berjalan.'
      );
    }

    if (!user) {
      const found = this.usersService.findByIdentifier(dto.identifier);
      if (!found) {
        throw new UnauthorizedException('Akun tidak ditemukan atau kata sandi salah.');
      }
      user = found;
      await this.redisService.setJson(lookupCacheKey, user, 300);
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
}
