# Multi-stage Dockerfile for VeloChart Core API (build from monorepo root)
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/desktop/package.json apps/desktop/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/chart-core/package.json packages/chart-core/package.json
COPY packages/entitlements/package.json packages/entitlements/package.json
COPY packages/indicators-wasm/package.json packages/indicators-wasm/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY services/core-api/package.json services/core-api/package.json

RUN pnpm install --frozen-lockfile --filter @velochart/core-api...

COPY packages/entitlements packages/entitlements
COPY services/core-api services/core-api

RUN pnpm --filter @velochart/core-api... build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/entitlements/package.json ./packages/entitlements/
COPY --from=builder /app/packages/entitlements/dist ./packages/entitlements/dist
COPY --from=builder /app/packages/entitlements/node_modules ./packages/entitlements/node_modules
COPY --from=builder /app/services/core-api/package.json ./services/core-api/
COPY --from=builder /app/services/core-api/dist ./services/core-api/dist
COPY --from=builder /app/services/core-api/node_modules ./services/core-api/node_modules

USER node
EXPOSE 4000
CMD ["node", "services/core-api/dist/index.js"]
