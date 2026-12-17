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
  const allowList = corsOrigin.split(',').map((o) => o.trim()).filter(Boolean);
  const reflectAny = allowList.length === 0 || allowList.includes('*');
  app.enableCors({
    // Token auth is carried in the Authorization header (not cookies), so
    // reflecting the request origin is safe and keeps the API deployable
    // behind any frontend origin. Pin CORS_ORIGIN to an allow-list to restrict.
    origin: reflectAny ? true : allowList,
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
