# Production Dockerfile for Railway.app, Render.com, Fly.io, or any VPS
# Runs BOTH Next.js Web Studio + Uzbek Telegram Bot + SQLite + Sharp in one container

FROM node:22-bookworm-slim

# Prisma & Sharp runtime dependencies (OpenSSL + CA certificates)
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies & generate Prisma client
COPY package.json package-lock.json* .npmrc ./
COPY prisma ./prisma/
RUN npm install

# Copy application source
COPY . .

# Build optimized Next.js production bundle
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL="file:./dev.db" npm run build && rm -f prisma/dev.db prisma/dev.db-journal

# Default persistent data directory (mount a Railway Volume or Render Disk at /app/data to persist across redeploys)
RUN mkdir -p /app/data /app/storage
ENV DATA_DIR=/app/data
ENV PORT=3000

EXPOSE 3000

CMD ["node", "scripts/start-prod.mjs"]
