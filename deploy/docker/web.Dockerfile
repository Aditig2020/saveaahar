# syntax=docker/dockerfile:1.7
# Static PWA served by unprivileged nginx. /api and /uploads are proxied to API_UPSTREAM.
ARG NODE_IMAGE=node:22-alpine
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace @saveaahar/shared --workspace @saveaahar/web --include-workspace-root=false --no-audit --no-fund
COPY packages/shared packages/shared
COPY apps/web apps/web
ARG VITE_MOCK=""
ENV VITE_MOCK=${VITE_MOCK}
RUN npm run build -w @saveaahar/shared && npm run build -w @saveaahar/web

FROM ${NGINX_IMAGE} AS runtime
ARG VERSION=dev
LABEL org.opencontainers.image.title="saveaahar-web" org.opencontainers.image.version="${VERSION}"
# Take the latest Alpine fixes, then go back to the image's unprivileged nginx user.
USER root
RUN apk upgrade --no-cache
USER 101
ENV API_UPSTREAM=http://saveaahar-api:8080 \
    NGINX_ENVSUBST_FILTER=API_UPSTREAM
COPY deploy/docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY deploy/docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
