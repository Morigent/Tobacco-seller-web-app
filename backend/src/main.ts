import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    })
  );

  const corsOrigin = configService.get<string>('CORS_ORIGIN', '');
  const allowList = corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
    .filter((o) => o !== '*');
  app.enableCors({
    // Tokens travel in the Authorization header (not cookies), so allowing
    // any origin is safe from CSRF. CORS_ORIGIN narrows the list; Vercel
    // preview/production domains and localhost are always allowed so the
    // deployed frontend can reach the API even when env vars are stale.
    origin(origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
      if (!origin) return callback(null, true);
      if (allowList.length === 0 || allowList.includes(origin)) return callback(null, true);
      try {
        const host = new URL(origin).hostname;
        if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) {
          return callback(null, true);
        }
      } catch {
        return callback(null, false);
      }
      return callback(null, false);
    },
    credentials: true,
  });

  if (
    configService.get<string>('NODE_ENV') === 'production' &&
    configService.get<string>('JWT_SECRET') === 'sentosa-kanvas-dev-secret-change-in-production'
  ) {
    throw new Error('JWT_SECRET must be changed in production.');
  }

  const port = Number(configService.get<string>('PORT', '3000'));
  await app.listen(port);
}

bootstrap();
