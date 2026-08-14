import 'reflect-metadata';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { buildOpenApiConfig } from './swagger';

// Generate the spec against in-memory adapters so no database is required.
process.env.PERSISTENCE_DRIVER = process.env.PERSISTENCE_DRIVER ?? 'memory';

/**
 * Emit the OpenAPI specification to `docs/openapi/openapi.json` without starting
 * an HTTP listener. Run via `npm run openapi:generate`.
 */
async function generate(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = SwaggerModule.createDocument(app, buildOpenApiConfig());

  const outPath = resolve(__dirname, '../../../docs/openapi/openapi.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf-8');

  await app.close();
  console.log(`OpenAPI specification written to ${outPath}`);
}

void generate();
