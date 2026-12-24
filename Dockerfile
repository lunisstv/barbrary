FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY data ./data
RUN mkdir storage && chown node:node storage
USER node
ENV NODE_ENV=production DB_PATH=/app/storage/catalog.sqlite PORT=4000
VOLUME /app/storage
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD wget -qO- http://127.0.0.1:4000/api/v1/ingredients?limit=1 >/dev/null || exit 1
CMD ["node", "src/server.ts"]
