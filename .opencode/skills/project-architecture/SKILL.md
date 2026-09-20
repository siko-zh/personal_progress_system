---
name: project-architecture
description: Архитектурные правила монорепозитория Personal Progress System. Используй при добавлении модулей, сервисов, инфраструктуры, зависимостей, при ревью структуры кода и перед любым архитектурным изменением. Триггеры — modular monolith, Kafka, микросервисы, package structure.
---

# Project Architecture

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 17, 29, 43.

## Базовые решения

- **ADR-001: Modular monolith.** Микросервисы не вводить. Причины: один
  product/domain, низкий трафик, простота разработки, тестирования и деплоя.
- **ADR-002: PostgreSQL — source of truth.** Redis — только cache / rate limiting /
  временное состояние / idempotency. Redis никогда не source of truth для прогресса.
- **ADR-004: Аналитика начинается rule-based / SQL-first.** Без ML.
- **ADR-006: Railway — первая production-платформа.**

## Правила

1. Не вводить микросервисы без обоснования.
2. Не вводить Kafka без реального event-driven сценария (MVP — application-level
   abstraction событий без Kafka).
3. Не переносить бизнес-логику в контроллеры.
4. Не дублировать доменные правила между модулями.
5. Изучать существующую архитектуру до изменений.
6. Не добавлять зависимости без обоснования.
7. Не создавать shared-пакет только потому, что монорепозиторий это позволяет —
   только при реальном дублировании.
8. **AI-провайдер — только за портом** (spec v3.0 §55): domain/application
   потребляют валидированные структуры; provider-специфичные вызовы не
   попадают в domain-сервисы. Календарная арифметика, recurrence и проверка
   конфликтов — детерминированный код, не модель (§50.1).

## Структура пакетов backend

```text
com.sikich.pps
├── identity      (auth, user)
├── planning      (goal, area, task, schedule)
├── tracking      (worksession, habit, dailystate, skipreason)
├── progress      (momentum, streak)
├── analytics     (weeklyreport, pattern, baseline)
├── integrations  (health)
├── notifications
└── shared        (error, security, time, events)
```

## Слои

```text
Controller → Application Service → Domain / business logic → Repository → PostgreSQL
```

## Инфраструктурный критерий

Каждая инфраструктурная технология должна решать конкретную задачу (spec §1.10).
Если задачу решает PostgreSQL — не добавлять Redis/Kafka/ML.

## Порядок бэклога

Backlog последовательный (spec §35). Не перескакивать к Kafka/health-интеграции,
пока tracking и analytics не стабильны.
