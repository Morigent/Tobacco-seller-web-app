import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';
import { PublicUser, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
export declare class AuthService {
    private readonly usersService;
    private readonly jwtService;
    private readonly redisService;
    private readonly configService;
    constructor(usersService: UsersService, jwtService: JwtService, redisService: RedisService, configService: ConfigService);
    login(dto: LoginDto): Promise<{
        accessToken: string;
        expiresIn: number;
        user: PublicUser;
    }>;
    logout(jti: string): Promise<{
        message: string;
    }>;
}
