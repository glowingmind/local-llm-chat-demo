# Stage 1: Build the Angular application
FROM node:22 AS build-client
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Build the Server
FROM node:22 AS build-server
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx tsc -p server/tsconfig.json --outDir dist/server

# Stage 3: Runtime
FROM node:22-slim
WORKDIR /app

# Install runtime dependencies for better-sqlite3 if needed
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

# Copy built files
COPY --from=build-client /app/dist/ ./dist/
COPY --from=build-server /app/dist/server ./server

RUN mkdir -p /app/data
COPY data.db /app/data/chat.db

# Remove build tools to keep image slim
RUN apt-get purge -y python3 make g++ && apt-get autoremove -y

EXPOSE 9999
ENV PORT=9999
ENV OLLAMA_HOST=http://host.docker.internal:11434
ENV DATABASE_PATH=/app/data/chat.db

CMD ["node", "server/server.js"]
