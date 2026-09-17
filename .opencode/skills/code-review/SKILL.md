---
name: code-review
description: Правила ревью кода Personal Progress System. Используй перед завершением задачи, перед коммитом, при проверке diff и при оценке чужого/своего кода. Триггеры — review, ревью, diff, качество кода, рефакторинг.
---

# Code Review

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 25.4–25.6, 36.

## Что проверять

```text
correctness      — код делает то, что заявлено в acceptance criteria
maintainability  — понятно ли через 6 месяцев
duplication      — нет ли дублирования доменных правил
naming           — имена отражают смысл, единый стиль
complexity       — нет ли лишней сложности (YAGNI)
performance      — нет ли очевидных проблем (N+1, лишние запросы)
security         — см. skill security-review
tests            — есть ли релевантные тесты, проходят ли
```

## Процесс

```text
READ → PLAN → IMPLEMENT → TEST → REVIEW → COMMIT
```

1. Перед ревью — `git diff` целиком.
2. Проверить, что изменение минимально и не трогает лишнее.
3. Проверить, что не изменены продуктовые инварианты (skill `product-rules`).
4. Проверить, что бизнес-логика не в контроллерах, DTO не подменены entity.
5. Убедиться, что build и тесты проходят.
6. Оценить, не добавлены ли зависимости без обоснования.

## Definition of Done (spec §36)

```text
[ ] требование реализовано
[ ] правильный модуль/слой
[ ] тесты добавлены где уместно
[ ] релевантные тесты проходят
[ ] build проходит
[ ] миграции включены, если менялась схема
[ ] DTO/API-контракт проверен
[ ] authorization проверен
[ ] mobile states обработаны (для UI)
[ ] нет лишних зависимостей
[ ] git diff просмотрен
[ ] документация обновлена, если изменилось поведение
```

## Коммиты

Маленькие семантические коммиты:

```text
feat(auth): add refresh token flow
feat(tracking): add work session timer
feat(progress): calculate daily momentum
fix(analytics): suppress low sample patterns
```

Scope соответствует модулю: `auth`, `tracking`, `progress`, `analytics`, …
