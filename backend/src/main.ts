import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);

  // Secure HTTP headers
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());

  // Strict CORS — explicit allowlist, credentials for cookie auth
  const origins = config.get<string[]>('corsOrigins') ?? ['http://localhost:3000'];
  app.enableCors({ origin: origins, credentials: true, methods: ['GET','POST','PATCH','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization','X-Idempotency-Key'] });

  const prefix = config.get<string>('apiPrefix') ?? 'api/v1';
  app.setGlobalPrefix(prefix);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
  app.useGlobalFilters(new HttpExceptionFilter());

  // Swagger / OpenAPI
  const swaggerConfig = new DocumentBuilder()
    .setTitle('CAROL API')
    .setDescription('CAROL — Smart Business Management. Multi-tenant REST API.')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('carol_access')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${prefix}/docs`, app, document);
  // raw OpenAPI JSON
  app.getHttpAdapter().getInstance().get(`/${prefix}/openapi.json`, (_req: unknown, res: { json: (x: unknown) => void }) => res.json(document));

  app.enableShutdownHooks();

  const port = config.get<number>('port') ?? 3001;
  await app.listen(port, '0.0.0.0');
  logger.log(`CAROL backend listening on :${port}/${prefix} (docs at /${prefix}/docs)`);
}

void bootstrap();
