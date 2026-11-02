# Personal Progress System — Mobile

Expo / React Native приложение. Source of truth: `../../docs/product/personal-progress-system-spec.md`.

## Стек

Expo SDK 57, React Native 0.86, TypeScript, Expo Router, TanStack Query, Zustand,
React Hook Form, Zod, Expo SQLite. SecureStore holds appearance/language
preferences and the owner's optional AI key; the retired account credentials
are deleted on launch. Руководство по проекту: `../../docs/guide.md`.

Spec v3.1 §0.5 / ADR-010: no account, email, password, remote product API or
PostgreSQL required. Native product data stays in `pps.db` on the device.

## Структура

```text
src/
├── app/          # accountless onboarding, tabs and modals
├── components/   # переиспользуемые примитивы
├── features/     # экраны и логика по фичам (today, progress, analytics, goals, profile, tracking)
├── constants/    # тема и константы (дизайн-токены — UI001)
├── hooks/
├── local-data/   # ports, SQLite migrations/adapters and deterministic read models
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
npx expo export --platform web --output-dir dist-web
npx expo export --platform android --platform ios --output-dir dist-native
npx eas-cli build -p android --profile preview   # APK в облаке Expo
```

## Запуск без сервера

```bash
cd apps/mobile  # from repository root
npm ci
npm start
```

Для обычного использования не нужны `.env`, Docker, JVM или сеть. Первый запуск
предлагает необязательные вопросы; пропуск открывает пустую личную систему.
Перенос данных: Профиль → Резервная копия и данные. Восстановление заменяет весь
локальный план только после проверки файла и подтверждения. Это не cloud sync.

ИИ необязателен: свой ключ вводится в «Профиль → ИИ-помощник» и хранится только
в SecureStore; relay — `apps/mobile/.env.example` и `../../docs/api/ai-relay.md`.
`EXPO_PUBLIC_API_URL` больше не используется. Ключи провайдера не входят в сборку.

## Web QA

Web не заменяет проверку нативного SQLite на устройстве. При ошибке dev worker
`Worker chunk not found` используйте production export с isolation headers:

```bash
npx expo export --platform web --output-dir dist-web
npx expo serve dist-web --port 4177
```

Один origin должен владеть SQLite-базой только в одной вкладке одновременно.
Не очищайте browser storage для исправления worker: это удаляет локальные данные.
Hermes JS export не является сборкой APK/IPA; системные picker/share, перезапуск,
offline и accessibility на Android/iOS остаются release QA (LF010).

## Примечания

- Перед написанием кода сверяться с versioned docs: https://docs.expo.dev/versions/v57.0.0/
- Нативный код (позже, Huawei) требует development build — Expo Go не подходит.
- В тестах один рендер на тест: не использовать `rerender` и не делать
  несколько `render` в одном тесте — это ломает последующие рендеры в том же
  файле (особенность React Native Testing Library 14 + React 19).
