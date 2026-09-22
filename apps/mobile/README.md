# Personal Progress System — Mobile

Expo / React Native приложение. Source of truth: `../../docs/product/personal-progress-system-spec.md`.

## Стек

Expo SDK 57, React Native 0.86, TypeScript, Expo Router, TanStack Query, Zustand,
React Hook Form, Zod, Expo SecureStore.

## Структура

```text
src/
├── app/          # маршруты Expo Router (таб-шелл: Today, Progress, Analytics, Goals, Profile)
├── components/   # переиспользуемые примитивы
├── features/     # экраны и логика по фичам (today, progress, analytics, goals, profile, tracking)
├── constants/    # тема и константы (дизайн-токены — UI001)
├── hooks/
└── global.css
```

## Команды

```bash
npm start          # dev-сервер Expo
npm run android    # Android
npm run ios        # iOS (нужен macOS)
npm run web        # web
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Jest (jest-expo + React Native Testing Library)
npm run export     # сборка бандла
```

## Примечания

- Перед написанием кода сверяться с versioned docs: https://docs.expo.dev/versions/v57.0.0/
- Нативный код (позже, Huawei) требует development build — Expo Go не подходит.
- В тестах один рендер на тест: не использовать `rerender` и не делать
  несколько `render` в одном тесте — это ломает последующие рендеры в том же
  файле (особенность React Native Testing Library 14 + React 19).
