# Personal Progress System

Персональная mobile-first система отслеживания долгосрочного прогресса.
Показывает, как маленькие регулярные действия превращаются в измеримый результат,
и помогает находить личные закономерности продуктивности.

> **Source of truth:** [`docs/product/personal-progress-system-spec.md`](docs/product/personal-progress-system-spec.md)
> Спецификация v3.0. Продуктовые инварианты, метрики и архитектурные принципы
> не меняются без явной команды владельца продукта.

## Основная цепочка продукта

```text
GOAL → AREA / SKILL → TASK → WORK SESSION → RESULT → MOMENTUM → ANALYSIS → PERSONAL PATTERN → BETTER PLAN
```

## Технологический стек

| Слой            | Технологии                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| Mobile          | React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand       |
| Backend         | Java 25 LTS, Spring Boot 4.1.x, Spring Security, Spring Data JPA, Flyway   |
| Database        | PostgreSQL                                                                 |
| Cache           | Redis (не source of truth для прогресса)                                   |
| Messaging       | Kafka — только в поздней фазе, при наличии event-driven сценария           |
| Native (later)  | Kotlin, Expo Modules API, Huawei Health Kit                                 |
| CI / Deployment | GitHub Actions, Docker Compose (local), Railway (production)               |

## Структура репозитория

```text
personal-progress-system/
├── apps/
│   └── mobile/             # Expo / React Native приложение
├── services/
│   └── backend/            # Spring Boot modular monolith
├── docs/
│   ├── product/            # спецификация — source of truth
│   ├── architecture/       # ADR и схемы
│   ├── api/                # OpenAPI / описание контрактов
│   ├── analytics/          # momentum-spec, формулы, паттерны
│   └── ui/                 # дизайн-система, описания экранов
├── infra/
│   ├── docker/             # docker-compose, Dockerfile-и
│   └── railway/            # конфигурация production
├── .opencode/
│   └── skills/             # проектные skills для AI-агента
├── AGENTS.md               # инструкции для AI-агента
└── README.md
```

## Архитектурные принципы (кратко)

- **Modular monolith** вместо микросервисов (ADR-001).
- **PostgreSQL — source of truth** (ADR-002).
- **Momentum ≠ Streak ≠ Historical Progress** (ADR-003).
- Аналитика сначала rule-based / SQL-first, без ML (ADR-004).
- Huawei Health — опциональный слой интеграции, не зависимость MVP (ADR-005).
- Каждая инфраструктурная технология должна иметь конкретную задачу (spec §1.10).

## Дорожная карта

| Фаза | Содержание                                          | Статус |
| ---- | --------------------------------------------------- | ------ |
| 0    | Foundation: repo, AGENTS.md, skills, docker, CI     | в работе |
| 1    | Data model: User, Goal, Area, Task, WorkSession, …  | —      |
| 2    | Auth: register, login, JWT, refresh, ownership       | —      |
| 3    | Tracking: timer, manual sessions, result notes       | —      |
| 3.5  | Version 3.0: AI-personalization (NL habits, availability, proposals) | — |
| 4    | Momentum: формула, snapshots, trend, streak, heatmap | —      |
| 5    | Dashboard: Today, Progress, History, Goals           | —      |
| 6    | Analytics: weekly report, best day/hour, baseline    | —      |
| 7    | Recovery: активация, minimum-day план, re-entry      | —      |
| 8    | UI polish: Figma design system, визуальная проверка  | —      |
| 9    | Production: Docker, GitHub Actions, Railway          | —      |
| 10   | Huawei: native module, sleep/workout sync            | —      |
| 11   | Kafka — только при обоснованной необходимости        | —      |

## Работа с AI-агентом

- Инструкции агента: [`AGENTS.md`](AGENTS.md)
- Детальный план задач: [`docs/architecture/backlog.md`](docs/architecture/backlog.md)
- Проектные skills: [`.opencode/skills/`](.opencode/skills/)
- Режим работы — одна задача за раз (spec §25.3), цикл READ → PLAN → IMPLEMENT → TEST → REVIEW → COMMIT.
