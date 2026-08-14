import 'reflect-metadata';
import helmet from 'helmet';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { buildOpenApiConfig, SWAGGER_UI_PATH } from './swagger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });

  // Baseline HTTP hardening.
  app.use(helmet());

  // Reject unknown/extra properties to reduce mass-assignment risk.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = app.get(ConfigService);
  const env = config.get<string>('app.env') ?? 'development';
  const port = config.get<number>('app.port') ?? 3000;

  // Serve interactive API docs outside production only.
  if (env !== 'production') {
    const document = SwaggerModule.createDocument(app, buildOpenApiConfig());
    SwaggerModule.setup(SWAGGER_UI_PATH, app, document);
  }

  await app.listen(port);
  console.log(`QiBook API listening on port ${port} (env: ${env})`);
}

void bootstrap();
