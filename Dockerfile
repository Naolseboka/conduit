# syntax=docker/dockerfile:1.4

FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package*.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/domain/package.json ./packages/domain/
COPY packages/queue/package.json ./packages/queue/
COPY packages/scheduler/package.json ./packages/scheduler/
COPY packages/analytics/package.json ./packages/analytics/
COPY packages/notifications/package.json ./packages/notifications/
COPY packages/search/package.json ./packages/search/
COPY packages/permissions/package.json ./packages/permissions/
COPY packages/audit/package.json ./packages/audit/
COPY packages/reporting/package.json ./packages/reporting/
COPY packages/repositories/package.json ./packages/repositories/
COPY packages/workers/package.json ./packages/workers/
COPY apps/api/package.json ./apps/api/
COPY apps/worker/package.json ./apps/worker/
COPY apps/web/package.json ./apps/web/

# Install all deps
FROM base AS deps
RUN npm ci

# Build packages
FROM deps AS builder
COPY . .
RUN npm run build

# API target
FROM node:20-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api ./apps/api
COPY --from=builder /app/package.json ./package.json
EXPOSE 3000
CMD ["node", "apps/api/dist/server.js"]

# Worker target
FROM node:20-alpine AS worker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/worker ./apps/worker
COPY --from=builder /app/package.json ./package.json
CMD ["node", "apps/worker/dist/index.js"]

# Web target (nginx)
FROM node:20-alpine AS web-builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build -w apps/web

FROM nginx:alpine AS web
COPY --from=web-builder /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
