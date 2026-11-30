# syntax=docker/dockerfile:1.7

# --- Stage 1: build ---
FROM node:22-alpine AS build
WORKDIR /app

# Build tools for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci

COPY . .
# The app opens its SQLite file at build time; give it an empty data dir.
RUN mkdir -p data && npm run build

# Prune to production deps
RUN npm prune --omit=dev


# --- Stage 2: runtime ---
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=80 \
    HOST=0.0.0.0 \
    DB_PATH=/data/debt.db

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/.next ./.next
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./next.config.ts

RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 80

CMD ["node", "server.js"]