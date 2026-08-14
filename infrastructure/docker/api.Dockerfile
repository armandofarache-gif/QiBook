# =============================================================================
# QiBook API image (multi-stage). Builds the NestJS API within the monorepo.
# =============================================================================

# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /repo

# Copy manifests first for better layer caching.
COPY package.json package-lock.json* ./
COPY tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json

# Install all workspace dependencies (dev included for build).
RUN npm install

# Copy sources needed to build the API and its workspace dependencies.
COPY packages/shared-types packages/shared-types
COPY apps/api apps/api

# Build shared-types, then the API.
RUN npm run build --workspace @qibook/shared-types \
  && npm run build --workspace @qibook/api

# ---- Runtime stage ----
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Copy the built repo (node_modules + dist) from the build stage.
COPY --from=build /repo /app

WORKDIR /app/apps/api
EXPOSE 3000

# Run as the non-root user provided by the node image.
USER node

CMD ["node", "dist/main.js"]
