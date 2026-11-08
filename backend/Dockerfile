# ---- build ----
FROM node:22-trixie-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- runtime ----
FROM node:22-trixie-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_PATH=/data/database.sqlite
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
VOLUME /data
EXPOSE 3001
CMD ["node", "dist/server.js"]
