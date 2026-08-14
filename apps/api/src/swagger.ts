import { DocumentBuilder } from '@nestjs/swagger';

/**
 * Shared OpenAPI document metadata, used both when serving Swagger UI and when
 * emitting the static spec artifact.
 */
export function buildOpenApiConfig() {
  return new DocumentBuilder()
    .setTitle('QiBook API')
    .setDescription(
      'REST API for QiBook — appointment management for a private Chinese medicine clinic. ' +
        'Phase 1 exposes health endpoints only.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
}

/** Path where Swagger UI is served (non-production only). */
export const SWAGGER_UI_PATH = 'docs';
