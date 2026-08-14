# OpenAPI

The OpenAPI specification is generated from the API's Swagger decorators.

Generate/refresh the artifact:

```bash
npm run openapi:generate
```

This writes `openapi.json` to this directory. In non-production environments the
same document is served interactively at `http://localhost:3000/docs`.

The file is generated and git-ignored; do not edit it by hand.
