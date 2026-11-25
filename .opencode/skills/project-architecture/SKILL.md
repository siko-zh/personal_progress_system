---
name: project-architecture
description: Архитектурные правила репозитория Personal Progress System. Используй при добавлении модулей, слоёв, зависимостей, при ревью структуры кода и перед любым архитектурным изменением.
---

# Project Architecture

Спецификация: `docs/product/personal-progress-system-spec.md`, `docs/architecture/adr-010-local-first-no-accounts.md`.

## Базовые решения

- **ADR-010: Accountless local-first.** Единственное рабочее приложение — `apps/mobile`
  (Expo / React Native / TypeScript). Источник истины — локальная SQLite (`pps.db`) на
  устройстве. Аккаунтов, паролей, JWT, серверной БД и облачной синхронизации нет.
- **ADR-003: Momentum ≠ Streak ≠ Historical Progress.**
- **ADR-004: Аналитика rule-based / SQL-first.** Без ML.

## Слои `apps/mobile`

```text
Expo Router screen (src/app/)
  ↓
Feature screen & hooks (src/features/<domain>/)
  ↓
Read models & deterministic domain logic (*-read-model.ts, src/local-data/)
  ↓
Repository ports (planning.ts, tracking.ts, workspace.ts)
  ↓
SQLite adapter (expo-sqlite) / in-memory adapter (tests)
```

## Правила

1. Не класть SQL и бизнес-правила в React-компоненты и маршруты.
2. Не дублировать доменные расчёты между экранами — выносить в `src/local-data/` или `*-read-model.ts`.
3. Все мутации данных должны обновлять UI и Android-виджет через `invalidateLocalQueries` / `refreshWidgets`.
4. **AI-провайдер — только за портом** (`src/local-data/ai/model.ts`, spec §55):
   ключ владельца в SecureStore (BYOK) или опциональный stateless relay (`docs/api/ai-relay.md`).
   Календарная арифметика, recurrence и проверка конфликтов — только детерминированный код (§50.1).
5. Не добавлять серверную инфраструктуру, Kafka, Redis или ML без явной задачи (spec §1.10).
6. Не добавлять зависимости без обоснования и проверки совместимости с Expo SDK 57.
