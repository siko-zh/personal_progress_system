---
name: testing
description: Стратегия тестирования Personal Progress System. Используй при написании и запуске тестов, добавлении фич, регрессиях Momentum/аналитики, проверке timezone-границ и ownership. Триггеры — unit test, integration test, JUnit, Testcontainers, тест, coverage.
---

# Testing

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 25.5, 36, 41.

## Принцип завершения задачи

Задача не выполнена, если падает build, падают тесты, остались lint/static errors
или не выполнены acceptance criteria (spec §25.5).

## Backend

```text
Unit              — доменные расчёты
Integration       — репозитории / API
API/controller    — контракты и валидация
Security          — авторизация и ownership
```

Приоритетные тесты:

```text
Momentum formula
Streak transitions
Recovery activation
Daily timezone boundaries
Weekly aggregation
X→Y sample suppression
User ownership
```

## Mobile

```text
component tests где полезно
navigation tests
state tests
critical interaction tests
Expo visual verification
```

## End-to-end (минимум)

Критический путь:

```text
register → create goal → create task → run session → complete session
→ Momentum updates → weekly report reflects session
```

## Правила

1. Тест проверяет поведение, а не реализацию.
2. Для формул (Momentum, streak, recovery, analytics) — регрессионные тесты обязательны.
3. Новый баг → сначала/вместе с фиксом добавляется regression test.
4. Не тестировать приватные детали; тестировать границы модуля.
5. Тестовые данные — без реальных персональных/health-данных.

## Команды

```text
Backend: mvn test   (или ./mvnw test)
Mobile:  npm test
```
