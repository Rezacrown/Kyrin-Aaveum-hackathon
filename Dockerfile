# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.8.1 --activate
WORKDIR /app

# ------------------------------------------------------------------------------
# 1. Install workspace dependencies (preserving pnpm workspace symlinks)
# ------------------------------------------------------------------------------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/aevum/package.json ./packages/aevum/package.json
COPY packages/kyrin-core/package.json ./packages/kyrin-core/package.json
COPY contracts/package.json ./contracts/package.json
COPY web/package.json ./web/package.json
COPY examples/package.json ./examples/package.json

RUN pnpm install --frozen-lockfile

# ------------------------------------------------------------------------------
# 2. Build Next.js standalone app (works cleanly without DATABASE_URL at build)
# ------------------------------------------------------------------------------
FROM deps AS builder
COPY packages/aevum ./packages/aevum
COPY packages/kyrin-core ./packages/kyrin-core
COPY web ./web

ARG NEXT_PUBLIC_KYRIN_MODE=live
ARG NEXT_PUBLIC_CHAIN_ID=44005
ARG NEXT_PUBLIC_RPC_URL=https://rpc-test.qday.info
ARG NEXT_PUBLIC_TUSD8_ADDRESS=0x456569838f1d43009A91ebA4263147Afd7233483
ARG NEXT_PUBLIC_CARD_VAULT_ADDRESS=
ARG NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS=
ARG NEXT_PUBLIC_PRIVY_APP_ID=
ARG NEXT_PUBLIC_APP_URL=

ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_KYRIN_MODE=$NEXT_PUBLIC_KYRIN_MODE
ENV NEXT_PUBLIC_CHAIN_ID=$NEXT_PUBLIC_CHAIN_ID
ENV NEXT_PUBLIC_RPC_URL=$NEXT_PUBLIC_RPC_URL
ENV NEXT_PUBLIC_TUSD8_ADDRESS=$NEXT_PUBLIC_TUSD8_ADDRESS
ENV NEXT_PUBLIC_CARD_VAULT_ADDRESS=$NEXT_PUBLIC_CARD_VAULT_ADDRESS
ENV NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS=$NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS
ENV NEXT_PUBLIC_PRIVY_APP_ID=$NEXT_PUBLIC_PRIVY_APP_ID
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

RUN pnpm --filter web build

# ------------------------------------------------------------------------------
# 3. Minimal production runner
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV KYRIN_MIGRATIONS_DIR=/app/packages/kyrin-core/drizzle

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/web/.next/static ./web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/web/public ./web/public
COPY --from=builder --chown=nextjs:nodejs /app/packages/kyrin-core/drizzle ./packages/kyrin-core/drizzle

USER nextjs
EXPOSE 3000

CMD ["node", "web/server.js"]
