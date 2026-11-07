FROM node:22-trixie-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV PORT=3001
ENV DB_PATH=/data/database.sqlite
EXPOSE 3001
CMD ["npm", "start"]
