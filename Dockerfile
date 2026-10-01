FROM node:22-alpine
ENV NODE_ENV=production TSP_HOST=127.0.0.1 TSP_PORT=3000 TSP_DATA_DIR=/app/.local
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
RUN mkdir -p /app/.local && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
