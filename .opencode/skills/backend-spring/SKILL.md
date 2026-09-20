---
name: backend-spring
description: Правила backend-разработки Personal Progress System на Java 25 / Spring Boot. Используй при работе в services/backend — контроллеры, сервисы, JPA, Flyway, DTO, валидация, транзакции, обработка ошибок, ownership checks. Триггеры — Spring, JPA, Hibernate, REST endpoint, migration.
---

# Backend — Spring Boot

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 16.2, 17, 18, 19, 20.

## Стек

```text
Java 25 LTS
Spring Boot (target 4.1.x)
Spring Security
Spring Data JPA / Hibernate
Flyway
Maven
REST / JSON, OpenAPI
Bean Validation
PostgreSQL
```

## Обязательные правила

1. **DTO boundaries.** API принимает и возвращает DTO, никогда JPA-сущности.
2. **Бизнес-логика — не в контроллерах.** Controller → Application Service →
   Domain → Repository. Контроллер только маппинг и делегирование.
3. **Bean Validation** на входных DTO.
4. **Транзакции** — на уровне application service, явно продуманы.
5. **Централизованная обработка ошибок** (`@ControllerAdvice`).
6. **Ownership checks.** Каждый ресурс проверяет владельца. `GET /tasks/{id}` не
   должен вернуть чужую задачу, даже если ID известен.
7. **Схема БД — только через Flyway-миграции.** Никогда не менять схему вручную.
8. **Таймзоны:** хранить абсолютные timestamps (UTC); дневные границы, streak,
   weekly report и расписание считать в таймзоне пользователя (spec §39).
9. **Конфигурация** — только через env vars / secret storage, никогда не хардкодить
   секреты (spec §24.5).
10. **Momentum** не изобретать в коде: формула живёт в `docs/analytics/momentum-spec.md`,
    веса — в конфигурации backend, не в mobile.
11. **AI (v3.0):** изменения планирования — только через proposals
    (`PlanProposal` / `ChangeProposal`): AI предлагает, backend валидирует,
    пользователь подтверждает. AI-адаптер — за портом `PlanningModelProvider`,
    не в domain. Ключи провайдера — через env.

## API

- Base path: `/api/v1`.
- Основные группы: `/auth`, `/goals`, `/tasks`, `/work-sessions`, `/dashboard`,
  `/progress`, `/analytics`, `/integrations/health`.
- Каждый endpoint — часть DTO-контракта; при изменении контракта обновлять
  документацию в `docs/api/`.

## Проверки перед завершением

```text
mvn test (или ./mvnw test)
сборка проходит
миграции добавлены, если менялась схема
ownership и валидация проверены
```
