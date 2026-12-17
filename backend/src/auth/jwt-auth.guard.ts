import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { RedisService } from '../redis/redis.service';
import { PublicUser } from '../users/users.service';

export interface JwtPayload {
  sub: string;
  jti: string;
  role: 'admin' | 'sales';
  identifier: string;
  name: string;
}

export interface CachedSession {
  jti: string;
  user: PublicUser;
  issuedAt: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: CachedSession;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Token autentikasi tidak ditemukan.');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Token tidak valid atau telah kedaluwarsa.');
    }

    let session: CachedSession | null;
    try {
      session = await this.redisService.getJson<CachedSession>(`auth:session:${payload.jti}`);
    } catch {
      throw new ServiceUnavailableException('Layanan cache Redis tidak tersedia.');
    }

    if (!session) {
      throw new UnauthorizedException('Sesi login telah berakhir atau sudah keluar.');
    }

    request.auth = session;
    return true;
  }

  private extractBearerToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) return null;
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    return token;
  }
}
