# Personal Progress System

Персональная mobile-first система отслеживания долгосрочного прогресса.
Показывает, как маленькие регулярные действия превращаются в измеримый результат,
и помогает находить личные закономерности продуктивности.

> **Руководство:** [`docs/guide.md`](docs/guide.md) — как пользоваться, как
> установить и обновить приложение, как устроен код.
>
> **Source of truth:** [`docs/product/personal-progress-system-spec.md`](docs/product/personal-progress-system-spec.md)
> Спецификация v3.1. Продуктовые инварианты, метрики и архитектурные принципы
> не меняются без явной команды владельца продукта.

## Основная цепочка продукта

```text
TRACK → HABIT / TASK → WORK SESSION → RESULT → MOMENTUM → ANALYSIS → PERSONAL PATTERN → BETTER PLAN
```

## Local-first без аккаунта

План, профиль, трекинг, прогресс и аналитика хранятся на устройстве. Аккаунт,
email, пароль, Docker, сетевой backend и удалённая БД для работы не нужны.
Первый запуск предлагает необязательную персонализацию. Перенос и восстановление
данных выполняются вручную через JSON backup, не через облачную синхронизацию.

```bash
cd apps/mobile
npm ci
npm start
```

Нужен Node.js 22.13+ (минимум Expo 57; тесты используют `node:sqlite`). Подробнее о native и web QA:
[`apps/mobile/README.md`](apps/mobile/README.md). Backup:
[`docs/architecture/local-backup-format.md`](docs/architecture/local-backup-format.md).

## Технологический стек

| Слой            | Технологии                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| Mobile          | React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand       |
| Product storage | Device-local SQLite, versioned migrations, repository ports/adapters       |
| Optional AI     | Owner's own key in device SecureStore (direct, OpenAI-compatible) or a stateless relay |
| Legacy only     | Retained Java 25 / Spring / PostgreSQL source, optional manual maintenance |
| Native (later)  | Kotlin, Expo Modules API, Huawei Health Kit                                 |
| CI              | Mobile lint, TypeScript, tests, web + Android/iOS JS exports                |

## Структура репозитория

```text
personal-progress-system/
├── apps/
│   └── mobile/             # Expo / React Native приложение
├── services/
│   └── backend/            # retained transitional legacy, not mobile runtime
├── docs/
│   ├── product/            # спецификация — source of truth
│   ├── architecture/       # ADR и схемы
│   ├── api/                # OpenAPI / описание контрактов
│   ├── analytics/          # momentum-spec, формулы, паттерны
│   └── ui/                 # дизайн-система, описания экранов
├── infra/
│   ├── docker/             # docker-compose, Dockerfile-и
│   └── railway/            # legacy deployment guidance, optional
├── .opencode/
│   └── skills/             # проектные skills для AI-агента
├── AGENTS.md               # инструкции для AI-агента
└── README.md
```

## Архитектурные принципы (кратко)

- **Device-local SQLite — source of truth**; accountless, no cloud sync (ADR-010).
- Feature logic depends on local repository ports, not network/auth adapters.
- AI proposes → deterministic local validation → user confirms → data changes.
- The optional relay contract does not require an account or product database.
- **Momentum ≠ Streak ≠ Historical Progress** (ADR-003).
- Аналитика сначала rule-based / SQL-first, без ML (ADR-004).
- Huawei Health — опциональный слой интеграции, не зависимость MVP (ADR-005).
- Каждая инфраструктурная технология должна иметь конкретную задачу (spec §1.10).

## План и legacy

Актуальные статусы и acceptance criteria находятся только в
[`docs/architecture/backlog.md`](docs/architecture/backlog.md).
Local-first этапы LF001–LF009 реализованы; native release QA — LF010.

Старый backend сохранён для истории и обслуживания, не используется mobile.
Его проверки запускаются отдельно через `Legacy backend (manual only)` в Actions.
Compose-сервисы имеют профиль `legacy`: для намеренного legacy запуска настройте
root `.env` по `services/backend/.env.example` и используйте
`docker compose --profile legacy up -d`. Railway deployment не является
обязательным. Существующие БД, контейнеры и deployments не удаляются.

ИИ необязателен: свой ключ вводится на телефоне в «Профиль → ИИ-помощник»
(решение AIK001), relay — [`docs/api/ai-relay.md`](docs/api/ai-relay.md).
Без ИИ все ручные функции доступны offline.

## Работа с AI-агентом

- Инструкции агента: [`AGENTS.md`](AGENTS.md)
- Детальный план задач: [`docs/architecture/backlog.md`](docs/architecture/backlog.md)
- Проектные skills: [`.opencode/skills/`](.opencode/skills/)
- Режим работы — одна задача за раз (spec §25.3), цикл READ → PLAN → IMPLEMENT → TEST → REVIEW → COMMIT.
