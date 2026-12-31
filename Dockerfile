FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run check && npm test && npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/var/lib/ohsnap BACKUP_DIR=/var/backups/ohsnap
RUN mkdir -p "$DATA_DIR" "$BACKUP_DIR" && chown node:node "$DATA_DIR" "$BACKUP_DIR"
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.ts ./
COPY lib ./lib
COPY app/api ./app/api
COPY scripts/backup.mjs scripts/restore.mjs ./scripts/
USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "server.ts"]
