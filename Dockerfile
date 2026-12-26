FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
ENV DATABASE_URL=postgresql://work:work@db:5432/kaamboard
RUN npm run build \
  && mkdir -p /app/data/uploads \
  && chown -R node:node /app

ENV NODE_ENV=production
ENV UPLOAD_DIR=/app/data/uploads
EXPOSE 3000

ENTRYPOINT ["sh", "/app/docker/entrypoint.sh"]
