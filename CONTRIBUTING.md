# Contributing to LocalLlmChatDemo

First off, thank you for considering contributing to LocalLlmChatDemo!

## Development Workflow

### 1. Prerequisites
- Node.js 22.x
- npm
- Ollama (running locally)

> **Note on Docker & Ollama:** If testing via Docker, the container connects to the host's Ollama via `host.docker.internal:11434`. Ensure the host service is configured with `OLLAMA_HOST=0.0.0.0` to allow the bridge connection. On Linux, this is typically done via a systemd override (see README for details).

### 2. Installation
```bash
npm install
```

### 3. Running in Development Mode
You will need two terminals running:

**Terminal 1: Angular Frontend**
```bash
npm start
```
*Accessible at http://localhost:41327 (Proxied to port 9999)*

**Terminal 2: Express Backend**
```bash
npm run server
```
*Accessible at http://localhost:9999*

### 4. Code Standards
- We use **Prettier** for code formatting. Run `npx pretter --write .` before committing.
- Ensure all tests pass by running `npm test`.

## Docker Testing
Before submitting a PR, please verify the Docker build:
```bash
docker compose build
docker compose up -d
```
Check if the app is reachable at `http://localhost:9999`.
