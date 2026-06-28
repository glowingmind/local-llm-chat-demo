# LocalLlmChatDemo

This project is a sophisticated LLM-powered chat interface built with Angular and Express, designed to work with a local Ollama instance.

## 🐳 Docker Deployment (Recommended)

The easiest way to run the application is using Docker. This ensures all dependencies (including the database) are handled automatically.

### Prerequisites
- [Docker and Docker Compose](https://docs.docker.com/get-docker/) installed.
- [Ollama](https://ollama.com/) installed and running on your host machine.

### Running the App
1. **Allow Docker to access your local Ollama**:
   Ollama must be configured to listen on all interfaces. On Linux (systemd):
   - Run `sudo systemctl edit ollama.service`
   - Add the following block at the top:
     ```ini
     [Service]
     Environment="OLLAMA_HOST=0.0.0.0"
     ```
   - Reload and restart: `sudo systemctl daemon-reload && sudo systemctl restart ollama`

2. **Start the containers**:
   ```bash
   docker compose up -d
   ```

3. **Access the application**:
   Open your browser to [http://localhost:9999](http://localhost:9999).

---

## 🛠️ Development Setup

If you want to contribute to the code, follow these steps to set up your local development environment.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## 🏢 Architecture

- **Frontend**: Angular 21 (Material Design, Highlight.js for code snippets, Marked for markdown)
- **Backend**: Express.js (TypeScript)
- **Database**: SQLite (via `better-sqlite3`)
- **LLM Engine**: Ollama (Running on host machine for GPU performance)

## 📁 Project Structure

- `src/app/`: Angular components and services.
- `server/`: Express server, authentication logic, and SQLite database schema.
- `public/`: Static assets.

## 🤝 Contributing

1. Fork the project.
2. Create your feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
