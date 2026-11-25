---
name: database
description: Правила работы с локальной SQLite, миграциями и резервным копированием в Personal Progress System. Используй при изменении схемы, миграций, репозиториев, формата бэкапа и часовых поясов.
---

# Database — Local SQLite & Backups

Спецификация: `docs/architecture/adr-010-local-first-no-accounts.md`, `docs/architecture/local-backup-format.md`, `docs/product/personal-progress-system-spec.md` §39.

## Правила

1. **Только версионируемые миграции** в `apps/mobile/src/local-data/migrations.ts`
   (`LOCAL_SCHEMA_VERSION`). Каждая миграция применяется один раз в транзакции.
   Уже применённые миграции не редактируются задним числом.
2. **Обратная совместимость бэкапов обязательна.** При добавлении новой миграции
   обновляй `apps/mobile/src/local-data/backup/schema.ts` и `service.ts` так,
   чтобы старые JSON-бэкапы безопасно обновлялись при восстановлении, а новые
   проходили round-trip с SHA-256 проверкой.
3. **Паритет адаптеров:** изменения в `sqlite-*-repository.ts` должны
   соответствовать `in-memory-*-repository.ts` и валидации (`planning-validation.ts`,
   `tracking-state.ts`).
4. **UTC при хранении, `workspace.timezone` — для дневных границ** (`src/local-data/time.ts`).
   Никогда не использовать системную таймзону устройства для расчётов дней и недель.
5. **Параметризованный SQL** — никаких строковых подстановок значений; `PRAGMA foreign_keys = ON`.

## Checklist для миграции

```text
[ ] добавлена новая версия в migrations.ts, старые не изменены
[ ] CHECK / FK / индексы продуманы
[ ] тест миграции на настоящей SQLite (migrations.test.ts)
[ ] обновлены backup/schema.ts, local-backup-format.md и backup/service.test.ts
[ ] timestamps в UTC, даты — YYYY-MM-DD в timezone профиля
```
