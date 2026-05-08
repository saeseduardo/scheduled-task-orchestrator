# Scheduled Task Orchestrator API

Backend para orquestar tareas programadas con NestJS, PostgreSQL, Redis y BullMQ. El proyecto está organizado como una API backend-only con worker asíncrono, documentación OpenAPI, autenticación JWT, rate limiting y ejecución completa con Docker Compose.

## Qué resuelve

Permite que usuarios autenticados programen tareas para ejecutarse en el futuro. Las tareas pueden ser:

- **HTTP**: llamadas a APIs externas con método, headers y body.
- **SCRIPT**: ejecución controlada de comandos permitidos como `node`, `python` o `python3`.

Cada ejecución queda auditada con estado, fecha, logs, resultado o error.

## Stack técnico

- **NestJS**: elegido por su soporte nativo de inyección de dependencias, módulos y testing unitario. Esto facilita aplicar Clean Architecture y desacoplar controladores, servicios y persistencia.
- **Prisma + PostgreSQL**: Prisma aporta tipado fuerte sobre el modelo de datos y PostgreSQL ofrece consistencia transaccional.
- **Redis + BullMQ**: permite programar trabajos con delay, reintentos y backoff exponencial sin bloquear la API.
- **Docker Compose**: levanta API, worker, PostgreSQL y Redis con un solo comando.

## Arquitectura

```text
scheduled-task-orchestrator/
├── src/
│   ├── auth/       # JWT, refresh token rotation, guards
│   ├── common/     # tipos compartidos
│   ├── prisma/     # servicio de persistencia
│   ├── tasks/      # casos de uso y endpoints de tareas
│   ├── worker/     # consumidor BullMQ
│   ├── app.module.ts
│   └── main.ts
├── prisma/
│   └── schema.prisma
├── test/
├── Dockerfile
├── docker-compose.yml
└── .github/workflows/ci.yml
```

La API recibe solicitudes HTTP, valida reglas de negocio y encola trabajos. El worker consume Redis, ejecuta la tarea y actualiza PostgreSQL con resultados, logs y errores.

## Seguridad

- **JWT access token** de vida corta.
- **Refresh token rotativo** almacenado como hash con bcrypt.
- **Rate limiting** global con `@nestjs/throttler`.
- **CORS** configurable por `CORS_ORIGIN`.
- **Helmet** para cabeceras HTTP defensivas.
- **Validación estricta** de DTOs con `class-validator`.
- **Scripts controlados** mediante allowlist de comandos.

## Documentación OpenAPI

Swagger queda disponible en:

```text
http://localhost:3000/docs
```

## Ejecución con Docker

Requisitos:

- Docker Desktop
- Docker Compose

Arranque completo:

```bash
docker compose up --build
```

Servicios:

- **API**: `http://localhost:3000`
- **Swagger**: `http://localhost:3000/docs`
- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`

El compose ejecuta `prisma db push` para crear el esquema inicial automáticamente.

## Endpoints principales

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /tasks`
- `GET /tasks`
- `PATCH /tasks/:id/cancel`

## Ejemplo de tarea HTTP

```json
{
  "name": "Health check",
  "type": "HTTP",
  "payload": {
    "url": "https://example.com",
    "method": "GET"
  },
  "scheduledAt": "2026-05-08T03:00:00.000Z"
}
```

## CI/CD

GitHub Actions ejecuta en cada push o pull request hacia `main`:

- instalación de dependencias,
- generación de Prisma Client,
- lint,
- tests,
- build,
- escaneo opcional con SonarCloud usando `SONAR_TOKEN`.

## Logging y monitoreo

El worker usa `pino` para logs estructurados. En producción se recomienda:

- enviar logs a stdout y recolectarlos con Docker, Loki, Datadog o CloudWatch,
- agregar correlation IDs por request,
- instrumentar métricas de cola como jobs activos, fallidos y completados,
- configurar alertas por aumento de tareas `FAILED`, latencia de cola o errores HTTP 5xx.

Los errores de ejecución se persisten en PostgreSQL en `Execution.error` y `Task.lastError`.

## Variables de entorno

Copiar `.env.example` a `.env` si quieres cambiar secretos o puertos:

```bash
cp .env.example .env
```

En producción, cambiar obligatoriamente:

- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `POSTGRES_PASSWORD`
- `CORS_ORIGIN`

## Mejoras futuras

- Cron expressions recurrentes.
- Webhooks de finalización.
- Métricas Prometheus.
- Migraciones Prisma versionadas para producción.
- Separación formal en capas `domain`, `application` e `infrastructure`.
