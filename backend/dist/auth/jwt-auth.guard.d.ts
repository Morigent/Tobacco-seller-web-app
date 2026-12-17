import { CanActivate, ExecutionContext } from '@nestjs/common';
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
export declare class JwtAuthGuard implements CanActivate {
    private readonly jwtService;
    private readonly redisService;
    constructor(jwtService: JwtService, redisService: RedisService);
    canActivate(context: ExecutionContext): Promise<boolean>;
    private extractBearerToken;
}
