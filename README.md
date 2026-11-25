# Personal Progress System

Персональная mobile-first система отслеживания долгосрочного прогресса.
Показывает, как маленькие регулярные действия превращаются в измеримый результат,
и помогает находить личные закономерности продуктивности.

> **Руководство:** [`docs/guide.md`](docs/guide.md) — как пользоваться, как
> установить и обновить приложение, как устроен код.
>
> **Source of truth:** [`docs/product/personal-progress-system-spec.md`](docs/product/personal-progress-system-spec.md)
> Спецификация v3.3. Продуктовые инварианты, метрики и архитектурные принципы
> не меняются без явной команды владельца продукта.

## Основная цепочка продукта

```text
TRACK → HABIT / TASK → WORK SESSION → RESULT → MOMENTUM → ANALYSIS → PERSONAL PATTERN → BETTER PLAN
```

## Local-first без аккаунта

План, профиль, трекинг, прогресс и аналитика хранятся на устройстве. Аккаунт,
email, пароль, Docker, сетевой backend и удалённая БД для работы не нужны.
Первый запуск предлагает необязательную персонализацию. Перенос и восстановление
данных выполняются вручную через JSON backup, не через облачную синхронизацию.

```bash
cd apps/mobile
npm ci
npm start
```

Нужен Node.js 22.13+ (минимум Expo 57; тесты используют `node:sqlite`). Подробнее о native и web QA:
[`apps/mobile/README.md`](apps/mobile/README.md). Backup:
[`docs/architecture/local-backup-format.md`](docs/architecture/local-backup-format.md).

## Технологический стек

| Слой            | Технологии                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| Mobile          | React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand       |
| Product storage | Device-local SQLite, versioned migrations, repository ports/adapters       |
| Optional AI     | Owner's own key in device SecureStore (direct, OpenAI-compatible) or a stateless relay |
| Widget          | `react-native-android-widget` («Сегодня» 4×2 для Android, EAS Build APK)   |
| CI              | Mobile lint, TypeScript, tests, web + Android/iOS JS exports                |

## Структура репозитория

```text
personal-progress-system/
├── apps/
│   └── mobile/             # Expo / React Native приложение
├── docs/
│   ├── product/            # спецификация — source of truth
│   ├── architecture/       # бэклог, архив, ADR, формат бэкапа, ход PP2
│   ├── api/                # контракт опционального stateless AI-relay
│   ├── analytics/          # momentum-spec, формулы, паттерны
│   └── qa/                 # актуальные скриншоты PP2 и чек-лист release QA
├── .opencode/
│   └── skills/             # проектные skills для AI-агента
├── AGENTS.md               # инструкции для AI-агента
└── README.md
```

## Архитектурные принципы (кратко)

- **Device-local SQLite — source of truth**; accountless, no cloud sync (ADR-010).
- Feature logic depends on local repository ports, not network/auth adapters.
- AI proposes → deterministic local validation → user confirms → data changes.
- The optional relay contract does not require an account or product database.
- **Momentum ≠ Streak ≠ Historical Progress** (ADR-003).
- Аналитика сначала rule-based / SQL-first, без ML (ADR-004).
- Каждая инфраструктурная технология должна иметь конкретную задачу (spec §1.10).

## План и ИИ

Актуальные статусы и acceptance criteria находятся только в
[`docs/architecture/backlog.md`](docs/architecture/backlog.md) (завершённая
история фаз вынесена в [`docs/architecture/backlog-archive.md`](docs/architecture/backlog-archive.md)).
Local-first этапы, UX-аудиты и редизайн Personal Progress 2 (DS200–DS207)
реализованы; далее — фикс найденных багов, стрики по трекам (STR001–STR003) и
приёмка на Android (DS2QA, LF010).

ИИ необязателен: свой ключ вводится на телефоне в «Профиль → ИИ-помощник»
(решение AIK001), контракт опционального relay — [`docs/api/ai-relay.md`](docs/api/ai-relay.md).
Без ИИ все ручные функции доступны offline.

## Работа с AI-агентом

Инструкции и правила работы агента — в [`AGENTS.md`](AGENTS.md).
Проектные skills — в `.opencode/skills/`.
