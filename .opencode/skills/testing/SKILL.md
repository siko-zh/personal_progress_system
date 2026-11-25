---
name: testing
description: Стратегия тестирования Personal Progress System (`apps/mobile`). Используй при написании и запуске тестов, добавлении фич, регрессиях Momentum/стриков/аналитики и проверке границ часовых поясов.
---

# Testing

Спецификация: `docs/product/personal-progress-system-spec.md` (§25.5, §36, §41).

## Принцип завершения задачи

Задача не выполнена, если падают `npm run lint`, `npm run typecheck`, `npm test`
или `expo export`, либо не выполнены acceptance criteria.

## Уровни тестов в `apps/mobile`

```text
Domain unit        — Momentum, стрик по треку, аналитика, planning-engine, time/DST
SQLite integration — миграции (migrations.test.ts), SQLite-репозитории (node:sqlite), бэкапы
Screen / UI tests  — Jest + React Native Testing Library (EN/RU, пустые/ошибочные состояния)
Boundary tests     — accountless-architecture.test.ts, translations-coverage.test.ts, tokens.test.ts
Visual QA          — expo export --platform web + проверка 412 и 320 px, светлая/тёмная темы
```

## Приоритетные регрессии

- формула Momentum и переходы стрика по треку;
- активация Recovery;
- границы суток и переходы DST в `workspace.timezone`;
- обратная совместимость бэкапов (v4–v7) и целостность SHA-256;
- детерминированная валидация AI-предложений;
- отсутствие непереведённых строк `t(...)`.

## Правила

1. Тест проверяет поведение, а не детали реализации.
2. Каждый исправленный баг сопровождается регрессионным тестом.
3. **RNTL 14 + React 19:** один `render` на тест (не использовать `rerender`).
4. Тестировать на обоих адаптерах (`sqlite` и `in-memory`), когда меняется логика репозитория.

## Команды (`apps/mobile`)

```text
npm run lint
npm run typecheck
npm test -- --watchAll=false
npx expo export --platform web --output-dir dist-web
```
