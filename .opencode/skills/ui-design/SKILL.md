---
name: ui-design
description: Правила UI/UX и дизайн-системы Personal Progress System. Используй при создании или изменении экранов, компонентов, стилей, токенов, графиков, пустых состояний и при работе с Figma. Триггеры — дизайн, дизайн-токены, компонент, экран, heatmap, карточка, кнопка.
---

# UI Design

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 12–15, 36.

## Философия

UI передаёт: **progress, direction, clarity, calmness**.

Запрещено:

```text
случайные purple/blue градиенты
гигантские скруглённые карточки без смысла
dashboard из 12 карточек
лишняя геймификация
визуально шумные графики
дублирование информации
типовой «AI-generated productivity» вид
```

## Главный принцип

**Каждый экран отвечает на один главный вопрос:**

```text
Today      → What should I do now?
Progress   → How far have I come?
Analytics  → Why do I perform like this?
History    → What have I actually done?
Goals      → What am I moving toward?
Profile    → How does the system work?
```

## Дизайн-система

До экранов создаются токены (раздел 14):

```text
Color tokens (semantic names): background.primary, text.secondary,
accent.primary, status.success, momentum.low/medium/high, …
Typography scale
Spacing scale
Radius tokens
Shadow/elevation rules
Icon rules
Button variants
Input states
Card rules
Chart rules
Empty / Loading / Error states
```

Запрещено раскидывать raw hex-значения по компонентам. Только семантические токены.

## Обязательные состояния

Для каждого экрана/компонента: loading, error, empty, success.
Базовые требования accessibility.

## Figma workflow (spec §15)

```text
Product requirement → Figma design → Design system → Figma MCP →
React Native implementation → Expo MCP visual verification
```

Figma — source of truth для крупных UI-изменений. Если Figma MCP недоступен в
OpenCode — Figma остаётся ручным источником дизайна, не форсировать интеграцию.

## Contribution graph

Heatmap (раздел 12): intensity может отражать Momentum или work effort —
выбранная метрика должна быть **явно подписана**. Tap по дню показывает
Momentum, focused work, tasks, sleep, workout.

## Definition of Done для UI (spec §36)

```text
соответствует утверждённому Figma-дизайну
работает на целевых размерах экрана
выполнена визуальная проверка
проверены базовые accessibility-требования
loading/error/empty states обработаны
```
