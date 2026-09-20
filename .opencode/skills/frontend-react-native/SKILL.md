---
name: frontend-react-native
description: Правила мобильной разработки Personal Progress System на React Native / Expo / TypeScript. Используй при работе в apps/mobile — экраны, навигация, запросы, состояние, компоненты. Триггеры — Expo Router, TanStack Query, Zustand, React Hook Form, Zod, mobile UI.
---

# Frontend — React Native / Expo

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 13, 16.1, 22.2.

## Стек

```text
React Native + Expo
TypeScript
Expo Router
TanStack Query
Zustand
React Hook Form
Zod
Expo SecureStore
SVG / Skia при необходимости
```

## Правила

1. **TypeScript** — строгая типизация, без `any` без необходимости.
2. **Feature-based структура:**
   ```text
   app/
   components/
   features/   (today, progress, analytics, goals, tracking)
   lib/
   api/
   hooks/
   store/
   theme/
   assets/
   ```
3. **Серверные данные — TanStack Query**, локальное UI-состояние — Zustand.
   Не дублировать серверный кэш в Zustand.
4. **Формы** — React Hook Form + Zod.
5. **Токены** — SecureStore; никогда не логировать токены и health-данные.
6. **Навигация** — максимум 4–5 табов: Today, Progress, Analytics, Goals, Profile.
7. **Веса/конфиг Momentum и формулы не хардкодить в mobile** — получать с backend.
8. **Каждый экран отвечает на один главный вопрос** (см. skill `ui-design`).
9. **Состояния экранов:** loading / error / empty / success обязательны.
10. **Expo SDK** — актуальная стабильная версия на момент bootstrap; development
    build для native-кода (Expo Modules API), не Expo Go.
11. **AI-proposals (v3.0):** UI показывает предложение компактно и редактируемо,
    с кнопками Create/Edit (accept/edit/reject); пользователь может менять
    отдельные поля без перезапуска flow (§46.6). Никаких применённых изменений
    до подтверждения.

## Проверки перед завершением

```text
npm run lint
npm test (когда настроено)
визуальная проверка через Expo MCP для UI-изменений
loading/error/empty states реализованы
```
