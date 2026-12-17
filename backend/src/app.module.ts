import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { RedisModule } from './redis/redis.module';
import { RedisService } from './redis/redis.service';
import { UsersModule } from './users/users.module';

@Controller('health')
export class HealthController {
  constructor(private readonly redisService: RedisService) {}

  @Get()
  async check() {
    let redisStatus = 'disconnected';
    try {
      const pong = await this.redisService.ping();
      redisStatus = pong === 'PONG' ? 'connected' : pong;
    } catch {
      redisStatus = 'unavailable';
    }
    return {
      status: 'ok',
      redis: redisStatus,
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    RedisModule,
    UsersModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
