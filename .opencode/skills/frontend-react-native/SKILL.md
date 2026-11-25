---
name: frontend-react-native
description: Правила мобильной разработки Personal Progress System на React Native / Expo / TypeScript. Используй при работе в apps/mobile — экраны, навигация, запросы, состояние, компоненты.
---

# Frontend — React Native / Expo

Спецификация: `docs/product/personal-progress-system-spec.md` (§0.5–§0.7, §12–§15).

## Стек

```text
React Native 0.86 + Expo SDK 57
TypeScript
Expo Router
TanStack Query (данные из локальной SQLite)
Zustand (настройки UI: тема, язык)
React Hook Form + Zod
Expo SQLite + Expo SecureStore
react-native-android-widget
```

## Правила

1. **Строгий TypeScript** — без `any` и `@ts-ignore`.
2. **Feature-based структура (`apps/mobile/src/`):**
   ```text
   app/          # маршруты Expo Router: (tabs), (modals), onboarding
   components/   # ui/ и design/ примитивы дизайн-системы PP2
   features/     # today, planning, habits, goals, tracking, history, progress, analytics, recovery, ai, backup, profile
   local-data/   # порты, SQLite/in-memory адаптеры, миграции, Momentum, аналитика, AI, бэкапы
   widgets/      # Android-виджет «Сегодня» 4×2
   lib/          # i18n, translations.ts, date, haptics
   store/        # Zustand (theme, locale)
   theme/        # токены Personal Progress 2
   ```
3. **Нет сетевого API для продуктовых данных** (ADR-010, проверяется `accountless-architecture.test.ts`).
   Единственный `fetch` — за портом `src/local-data/ai/model.ts`.
4. **Навигация** — 5 кнопок нижней панели: Сегодня · Статистика · «+» · Календарь · Прогресс;
   Треки (`/goals`) и Профиль (`/profile`) — скрытые маршруты.
5. **Локализация:** все строки через `t('…')`, переводы в `src/lib/translations.ts` (проверяется тестом).
6. **AI-предложения:** показываются редактируемо с явным подтверждением/отклонением;
   до нажатия «Применить» данные не меняются.
7. **Состояния экранов:** loading / error / empty / success обязательны; проверка на 412 и 320 px в светлой и тёмной темах.

## Проверки перед завершением

```text
npm run lint
npm run typecheck
npm test
npx expo export --platform web --output-dir dist-web (при UI-изменениях)
```
