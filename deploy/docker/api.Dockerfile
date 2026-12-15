# syntax=docker/dockerfile:1.7
# One image for the API and the worker (the worker runs `node dist/worker.js`).
# Build:  docker build -f deploy/docker/api.Dockerfile -t saveaahar-api .
ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace @saveaahar/shared --workspace @saveaahar/api --include-workspace-root=false --no-audit --no-fund
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @saveaahar/shared && npm run build -w @saveaahar/api

FROM ${NODE_IMAGE} AS deps
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --workspace @saveaahar/shared --workspace @saveaahar/api --include-workspace-root=false --no-audit --no-fund

FROM ${NODE_IMAGE} AS runtime
ARG VERSION=dev
ARG REVISION=unknown
LABEL org.opencontainers.image.title="saveaahar-api" \
      org.opencontainers.image.description="SaveAahar API and worker" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    APP_VERSION=${VERSION} \
    UPLOAD_DIR=/data/uploads
RUN mkdir -p /data/uploads && chown -R node:node /data
WORKDIR /app
COPY --from=deps --chown=node:node /src/node_modules ./node_modules
COPY --from=build --chown=node:node /src/package.json ./package.json
COPY --from=build --chown=node:node /src/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=node:node /src/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=node:node /src/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /src/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /src/apps/api/migrations ./apps/api/migrations
WORKDIR /app/apps/api
USER node
EXPOSE 8080 9091
# No init wrapper: the API and worker handle SIGTERM themselves (graceful drain), and run as PID 1.
CMD ["node", "dist/server.js"]
