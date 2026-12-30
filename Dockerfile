FROM node:22.18-bookworm-slim AS dependencies
WORKDIR /app
COPY package*.json ./
COPY api/package.json api/package.json
COPY web/package.json web/package.json
COPY mobile/package.json mobile/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/client/package.json packages/client/package.json
RUN npm ci
COPY . .
FROM dependencies AS web-build
ARG API_ORIGIN=http://api:4000
ENV API_ORIGIN=$API_ORIGIN NEXT_TELEMETRY_DISABLED=1
RUN npm run build
FROM node:22.18-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /app/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/web/.next/static ./web/.next/static
COPY --from=web-build --chown=node:node /app/web/public ./web/public
USER node
CMD ["node","web/server.js"]
FROM dependencies AS api
ENV NODE_ENV=production
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
WORKDIR /app/api
CMD ["node","--import","./src/telemetry.js","src/server.js"]
