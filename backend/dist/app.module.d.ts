import { RedisService } from './redis/redis.service';
export declare class HealthController {
    private readonly redisService;
    constructor(redisService: RedisService);
    check(): Promise<{
        status: string;
        redis: string;
        timestamp: string;
    }>;
}
export declare class AppModule {
}
