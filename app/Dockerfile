FROM node:22-alpine AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:22-alpine AS server
RUN apk add --no-cache python3 make g++
WORKDIR /server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build && npm prune --omit=dev

FROM litestream/litestream:0.3.13 AS litestream

FROM node:22-alpine
ENV NODE_ENV=production PORT=4817 DATA_DIR=/data WEB_DIR=/app/public
WORKDIR /app
COPY --from=server /server/node_modules ./node_modules
COPY --from=server /server/dist ./dist
COPY --from=server /server/package.json ./
COPY --from=web /web/dist ./public
COPY --from=litestream /usr/local/bin/litestream /usr/local/bin/litestream
COPY docker-entrypoint.sh ./
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 4817
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:$PORT/healthz || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
