# Legacy backend deployment to Railway (optional)

> PPS v3.1 is accountless and local-first (ADR-010). Railway, PostgreSQL and
> this retained Spring backend are not required for mobile use or release CI.
> This document is historical maintenance guidance, not a mobile deployment
> requirement. The backend is **not** the optional stateless AI relay and must
> not be represented as such. No existing deployments or databases are removed.

Backend собирается из `services/backend/Dockerfile` (контекст — `services/backend`).

## 1. Проект и база

1. Создать проект на [railway.app](https://railway.app) из GitHub-репозитория
   `personal_progress_system`.
2. `+ New` → `Database` → `Add PostgreSQL`.
3. `+ New` → `Database` → `Add Redis`.

## 2. Backend-сервис

1. `+ New` → `GitHub Repo` → выбрать репозиторий.
2. В настройках сервиса: **Root Directory** = `services/backend`.
   Dockerfile подхватится автоматически.
3. Вкладка **Settings → Healthcheck**: path `/actuator/health`.
4. Вкладка **Variables** — добавить:

```text
DATABASE_URL=${{Postgres.DATABASE_URL}}
DATABASE_USER=${{Postgres.PGUSER}}
DATABASE_PASSWORD=${{Postgres.PGPASSWORD}}
JWT_SECRET=<сгенерировать: openssl rand -base64 48>
CORS_ALLOWED_ORIGINS=https://<ваш-фронт-домен>
```

Имена `Postgres`/`Redis` — по названиям сервисов-плагинов в проекте;
подправьте под свои (`${{...}}` — Railway reference syntax).

## 3. Проверка

1. Deploy → дождаться `Active`.
2. Открыть `https://<service>.up.railway.app/actuator/health` — `{"status":"UP"}`.
3. Проверить миграции: в логах `Successfully applied N migrations`.

## 4. Нotes

- Flyway применяет миграции при старте — отдельная job не нужна.
- Redis пока не используется кодом (задел под rate limiting, Phase 9 / PROD004).
- Секреты — только через Railway Variables, никогда в git.
