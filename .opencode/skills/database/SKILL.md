---
name: database
description: Правила работы с PostgreSQL и Flyway в Personal Progress System. Используй при создании миграций, таблиц, индексов, изменении схемы, работе с timezone и JSONB. Триггеры — Flyway, migration, schema, index, SQL, timezone.
---

# Database — PostgreSQL + Flyway

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 16.3, 20, 39, 40.

## Правила

1. **Только Flyway.** Все изменения схемы — через миграции вида
   `V<номер>__<описание>.sql`. Никогда не менять production-схему вручную.
2. **PostgreSQL — source of truth.** Redis не хранит важный прогресс.
3. **JSONB — только когда решает реальную интеграционную задачу** (например,
   нормализованные/raw метаданные внешних систем). Не злоупотреблять.
4. **Индексы — на основе реальных запросов**, а не заранее «на всякий случай».
   Кандидаты:
   ```text
   (user_id, local_date)
   (user_id, started_at)
   (user_id, area_id)
   (user_id, status)
   ```
5. **UTC при хранении, timezone пользователя — для дневных границ.**
   Никогда не предполагать, что серверная таймзона = таймзона пользователя.
6. **Приватность.** Хранить только данные с продуктовой целью; health-данные —
   least-privilege; raw payloads — с ограниченным retention, access control,
   hash/version для дедупликации.
7. **Именование миграций:**

   ```text
   V1__create_users.sql
   V2__create_goals.sql
   V3__create_areas.sql
   V4__create_tasks.sql
   V5__create_work_sessions.sql
   V6__create_habits.sql
   V7__create_momentum.sql
   V8__create_health_records.sql
   V9__create_domain_events.sql
   ```

## Checklist для миграции

```text
[ ] миграция добавлена, не редактирует уже применённую
[ ] FK и constraints продуманы
[ ] индексы соответствуют запросам фичи
[ ] timestamps в UTC
[ ] DTO/entity соответствуют новой схеме
```
