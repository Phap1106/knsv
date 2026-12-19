# ==============================================================================
# PactVault Backend v6.0 — Multi-Stage Production Dockerfile
# Base: Debian Bookworm Slim (glibc) for reliable prebuilt `sharp` binaries
# ==============================================================================

FROM node:20-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ------------------------------------------------------------------------------
FROM node:20-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=4000 \
    NODE_OPTIONS="--max-old-space-size=384"

# Install production dependencies only and clear npm cache to keep image lean
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled NestJS output
COPY --from=builder /app/dist ./dist

# Create non-root runtime user and isolated private vault directories
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs pactvault \
    && mkdir -p /app/storage/private-vault \
                /app/storage/public-previews \
                /app/storage/user-qrs \
                /app/storage/chat-media \
                /app/storage/payment-receipts \
                /app/storage/review-media \
    && chown -R pactvault:nodejs /app

USER pactvault
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
