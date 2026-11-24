# Backlog — Personal Progress System

Детализация дорожной карты из спецификации:
`docs/product/personal-progress-system-spec.md` (§34–§36).

> При конфликте этого файла со спецификацией — приоритет у спецификации.
> Этот файл — рабочий план агента: одна задача за раз, статусы обновляются здесь.

## Как пользоваться

Статусы:

```text
[ ] todo        не начата
[~] in progress в работе (ровно одна задача)
[x] done        AC выполнены, тесты/сборка зелёные
[-] cancelled   отменена (с указанием причины)
```

Цикл задачи:

```text
READ → PLAN → IMPLEMENT → TEST → REVIEW → COMMIT
```

1. Прочитать спецификацию (релевантные разделы), этот файл и профильные skills.
2. Перед началом: отметить задачу `[~]`.
3. После: проверить AC, прогнать тесты/сборку, просмотреть `git diff`.
4. Коммит: `feat(scope): …` / `fix(scope): …` / `chore(scope): …`.
5. Отметить `[x]` и обновить статус в этом файле (отдельным коммитом
   `chore(plan): …` или включить в тот же коммит).

## Соглашения

```text
Backend:  services/backend, Maven Wrapper (./mvnw), Java 25
Mobile:   apps/mobile, npm
Миграции: services/backend/src/main/resources/db/migration
Docker:   docker compose up -d postgres redis
Ветки:    main (solo); крупная задача — feat/<task-id>
```

Технические решения по умолчанию:

```text
Spring Boot   — актуальная стабильная версия на момент P004 (проверить через Context7)
Expo SDK      — актуальная стабильная версия на момент P005
Backend tests — JUnit 5; интеграционные — Testcontainers (Docker доступен)
Mobile tests  — jest-expo + @testing-library/react-native
```

## Порядок и зависимости

```text
Phase 0 (P0xx)  Foundation — обязательно до всего
Phase 1–3       Data model → Auth → Tracking        (A → G → T → HB → SCH)
Version 3.0     AI-personalization                  (PR → AV → HB003 → AI)
Phase 4         Momentum                            (M000 обязателен до M001)
Phase 5         Dashboard API + UI-каркас           (D → UI003–UI005)
Phase 6         Analytics                           (AN)
Phase 7         Recovery                            (R)
Phase 8         UI polish                           (UI001+)
Phase 9         Production                          (PROD)
Phase 10        Huawei                              (H)
Phase 11        Kafka                               (K) — только при обосновании
```

Правило: не перескакивать фазы, пока предыдущая не стабильна (spec §35).
Внутри фазы задачи выполняются сверху вниз, если не указано иное.

---

# Phase 0 — Foundation

## [x] P001 — Initialize monorepo

Цель: структура репозитория по spec §29.
AC: git-репозиторий, `apps/mobile`, `services/backend`, `docs/*`, `infra/*`,
`.opencode/skills`, `.gitignore`. Выполнено.

## [x] P002 — Add AGENTS.md

Цель: инструкции агента по spec §30.
AC: приоритет источников, правила работы, разрешения, проверки. Выполнено.

## [x] P003 — Add OpenCode skills

Цель: 10 skills по spec §26.
AC: `.opencode/skills/<name>/SKILL.md` для product-rules, project-architecture,
backend-spring, frontend-react-native, ui-design, database, analytics, testing,
security-review, code-review. Выполнено.

## [x] P004 — Initialize Spring Boot backend

Цель: скелет `services/backend`, который собирается и стартует.

Объём:

- `pom.xml`: Java 25, Spring Boot 4.1.1, зависимости: webmvc, validation,
  actuator, springdoc-openapi; security — в A005; JPA/Flyway/PostgreSQL —
  в P007–P008.
- Maven Wrapper (`./mvnw`), т.к. глобального Maven нет.
- Главный класс `com.sikich.pps.PpsApplication`.
- Пакеты-заготовки модулей: `identity`, `planning`, `tracking`, `progress`,
  `analytics`, `integrations`, `notifications`, `shared`.
- `application.yml`; профили (`local`, `test`) добавляются вместе с datasource
  в P007–P008, секреты — через env.
- `/actuator/health`, OpenAPI UI.
- Smoke-тест загрузки контекста.

AC:

- [x] `./mvnw -q test` проходит
- [x] `./mvnw -q verify` проходит
- [x] приложение стартует (профиль по умолчанию)
- [x] `/actuator/health` → `UP`
- [x] `/swagger-ui` доступен (302 → UI), `/v3/api-docs` → 200
- [x] секретов и хардкода в конфигурации нет

Проверка: `./mvnw -q verify`; запуск приложения.
Зависит от: P001.

## [x] P005 — Initialize Expo mobile

Цель: скелет `apps/mobile`, который собирается и запускается.

Объём:

- `create-expo-app` (Expo SDK 57), TypeScript, Expo Router.
- Структура по spec §13.9 в `src/` (конвенция шаблона SDK 57); `lib/`, `api/`,
  `store/`, `theme/` добавляются с первыми реальными файлами (UI001 и далее).
- Зависимости: TanStack Query, Zustand, React Hook Form, Zod, Expo SecureStore,
  `@expo/vector-icons`.
- ESLint (expo flat config) + jest-expo + RNTL 14; path alias `@/`.
- Таб-шелл Today / Progress / Analytics / Goals / Profile с экранами-заглушками.

AC:

- [x] `npm run lint` без ошибок
- [x] `npm test` проходит (smoke-тест TodayScreen)
- [x] `npx tsc --noEmit` без ошибок
- [x] приложение собирается: `npx expo export --platform web` — 5 маршрутов
- [ ] визуальная проверка Expo MCP — отложена: Expo MCP в сессии недоступен,
      выполнить в UI-фазе (UI004) на устройстве/симуляторе

Проверка: `npm run lint && npm run typecheck && npm test`.
Зависит от: P001.

## [x] P006 — Configure Docker Compose

Цель: локальная инфраструктура PostgreSQL + Redis (spec §24.1).

Объём:

- `docker-compose.yml` в корне: `postgres:18-alpine`, `redis:8-alpine`.
- Healthchecks, named volumes, порты из `.env`.
- `.env.example` закоммичен; `.env` в `.gitignore`.
- Backend-контейнер отложен до PROD001 (нужен Dockerfile).

AC:

- [x] `docker compose up -d` поднимает сервисы healthy
- [x] `pg_isready` и `redis-cli ping` успешны
- [x] `.env.example` содержит все нужные переменные без секретов

Примечания:

- на локальной машине порт 5432 занят системным PostgreSQL, поэтому локальный
  `.env` использует `POSTGRES_PORT=5434` (в `.env.example` — также 5434);
  в `docker-compose.yml` маппинг `host:5432` (порт внутри контейнера)
- `POSTGRES_PASSWORD` обязателен: compose не стартует без него.

Зависит от: P001.

## [x] P007 — Configure PostgreSQL

Цель: backend подключается к локальному PostgreSQL.

Объём:

- Datasource-конфигурация через env (`DATABASE_URL` или `POSTGRES_*`).
- Интеграционные тесты на Testcontainers 2.x (`testcontainers-postgresql`,
  singleton-контейнер `postgres:18-alpine` в `AbstractIntegrationTest`).
- `spring.jpa.hibernate.ddl-auto: validate`, `open-in-view: false`.

AC:

- [x] приложение стартует с PostgreSQL из compose
- [x] интеграционный тест с Testcontainers подключается к БД
- [x] пароли/URL только из env
- [x] `./mvnw test` — 4/4 зелёные

Примечания:

- Boot 4.1.1 управляет Testcontainers 2.0.5 через BOM; артефакт —
  `testcontainers-postgresql`, класс — `org.testcontainers.postgresql.PostgreSQLContainer`
  (не generic).
- Для локального запуска переменные берутся из корневого `.env`.

Зависит от: P004, P006.

## [x] P008 — Configure Flyway

Цель: миграции применяются на старте и в тестах.

Объём:

- `spring-boot-starter-flyway` + `flyway-database-postgresql`, `db/migration`.
- `V1__create_users.sql`: таблица `users` по spec §4.1; timestamps `timestamptz`
  (UTC); уникальность email регистронезависимая (`ux_users_email_lower`).
- Интеграционные тесты: миграции применяются, схема на месте, `flyway validate`.

AC:

- [x] `./mvnw test` применяет миграции на Testcontainers (6/6 зелёные)
- [x] схема `users` соответствует spec §4.1
- [x] повторный запуск миграций идемпотентен (Flyway validate)
- [x] миграция применена к локальному compose-Postgres (проверено `\dt`)

Зависит от: P007.

## [x] P009 — Configure CI

Цель: GitHub Actions собирает и тестирует оба приложения (spec §24.3).

Объём:

- `.github/workflows/ci.yml`: jobs `backend` (Java 25, cache Maven,
  `./mvnw verify`) и `mobile` (Node 22, `npm ci`, lint, typecheck, test).
- Триггеры: push и PR в `main`; concurrency-группа с отменой устаревших run.

AC:

- [x] workflow валиден (YAML проверен)
- [x] локально команды job'ов зелёные (`./mvnw verify`, lint + typecheck + test)
- [x] оба job зелёные в GitHub Actions (run 35208930697: backend 1m2s, mobile 51s)
- [x] кэш зависимостей настроен (maven / npm)

Зависит от: P004, P005, наличие remote.

---

# Phase 1–3 — Data model, Auth, Tracking

Порядок: A → G → T → HB → SCH. Каждая сущность: миграция + entity + repository +
API (CRUD) + ownership-тест.

## [x] A001 — User entity

Цель: JPA-сущность `User` поверх `users` (создана в P008).

AC:

- [x] entity соответствует схеме (`ddl-auto: validate` проходит в интеграционных тестах)
- [x] timestamps UTC (`Instant` → `timestamptz`)
- [x] equals/hashCode по id
- [x] entity не возвращается из API (API ещё нет; DTO boundary — в A003)

Зависит от: P008.

## [x] A002 — User repository

Цель: методы доступа: `findByEmail`, `existsByEmail`.
AC:

- [x] `findByEmailIgnoreCase`, `existsByEmailIgnoreCase`
- [x] тесты: save/find, регистронезависимый поиск, дубликат email
      (`DataIntegrityViolationException` по `ux_users_email_lower`)
- [x] `./mvnw test` — 9/9 зелёные

Зависит от: A001.

## [x] A003 — Registration API

`POST /api/v1/auth/register`.

AC:

- [x] Bean Validation: email, password (min 8), timezone, locale (default `en`)
- [x] пароль хэшируется BCrypt, не логируется и не возвращается в ответе
- [x] 201 + `UserResponse` (DTO, не entity); 409 при дубликате email
- [x] timezone валидируется через `ZoneId`
- [x] rate limiting: in-memory 10 req/min на `/api/v1/auth/*`, 429 + `Retry-After`
- [x] централизованные ошибки: `GlobalExceptionHandler`, формат `ApiError`
- [x] тесты: 201 / 400 / 409 / 429, хэширование, отсутствие `passwordHash`
- [x] `./mvnw test` — 16/16 зелёные
- [x] live smoke: 201/409/400, BCrypt `$2a$10$` в БД

Примечания:

- Boot 4 использует Jackson 3 (`tools.jackson.databind.ObjectMapper`) —
  старый `com.fasterxml` bean не создаётся;
- rate limiter — `AuthRateLimitFilter`, порог в `app.auth.rate-limit.requests-per-minute`.

Зависит от: A002.

## [x] A004 — Login API

`POST /api/v1/auth/login`.

AC:

- [x] 200 + access JWT (15 мин) и opaque refresh token (30 дней);
      401 при неверных данных
- [x] одинаковый ответ `invalid_credentials` для «нет пользователя» и
      «неверный пароль»
- [x] refresh token хранится как SHA-256 хэш (`V2__create_refresh_tokens.sql`)
- [x] вход по email регистронезависим
- [x] `./mvnw test` — 20/20 зелёные; live smoke: 200/401, хэш в БД

Примечания:

- access JWT: HS256, issuer `pps-backend`, `sub` = user id; секрет — `JWT_SECRET`
  (base64, минимум 32 байта, fail-fast при неверном);
- `V2__create_refresh_tokens.sql` создана здесь (нужна для выдачи refresh);
  ротация/reuse detection — в A006;
- в тестовом профиле rate limit поднят до 1000, чтобы кэшированный контекст
  не упирался в лимит; `AuthRateLimitTest` переопределяет на 3.

Зависит от: A003.

## [x] A005 — JWT filter

AC:

- [x] stateless Security config: CSRF/basic/form-login отключены,
      `SessionCreationPolicy.STATELESS`
- [x] публичные: `/api/v1/auth/**`, `/actuator/health`, `/v3/api-docs/**`,
      `/swagger-ui/**`; остальное — только с токеном
- [x] без/с невалидным токеном защищённые endpoint'ы → 401
- [x] principal — user id: `CurrentUser.id()` в `shared/security`
- [x] `UserDetailsServiceAutoConfiguration` исключён (нет generated password в логах)
- [x] тесты: `SecurityTest` (401 без токена, 401 с мусорным токеном, 200 +
      principal с валидным); `./mvnw test` — 23/23
- [x] live smoke: health 200, info 401, login 401 (публичный), swagger 200

Зависит от: A004.

## [x] A006 — Refresh token flow

Таблица `refresh_tokens` создана в A004; здесь — ротация, reuse detection, logout.

AC:

- [x] `POST /auth/refresh` с ротацией: старый токен отзывается, выдаются новые
      access + refresh
- [x] повторное использование отозванного токена → 401 `invalid_refresh_token`
      + отзыв всех активных токенов пользователя (`REQUIRES_NEW`, чтобы отзыв
      не откатился вместе с ошибкой)
- [x] `POST /auth/logout` отзывает refresh (204)
- [x] просроченный/неизвестный токен → 401
- [x] `./mvnw test` — 28/28 зелёные
- [x] live smoke: refresh 200 с ротацией, reuse 401, logout 204, после logout 401

Примечания:

- access-токен stateless: после logout живёт до истечения (≤15 мин) — осознанный
  trade-off, полноценный blacklist при необходимости — в Phase 9;
- reuse detection отзывает все активные refresh-токены пользователя (для одного
  пользователя это и есть «цепочка»).

Зависит от: A005.

## [x] G001 — Goal entity

`V3__create_goals.sql` по spec §4.2: `status`
(ACTIVE/COMPLETED/ARCHIVED), `priority` (LOW/MEDIUM/HIGH), `start_date`,
`target_date`, FK на `users` с cascade, check-constraints
(включая `target_date >= start_date`), индексы `(user_id)` и `(user_id, status)`.

AC:

- [x] entity/repository: `findAllByUserIdOrderByCreatedAtDesc`,
      `findByIdAndUserId` (ownership)
- [x] тесты: defaults, ownership-фильтрация
- [x] `./mvnw test` — 30/30 зелёные

Зависит от: A005.

## [x] G002 — Area entity

`V4__create_areas.sql` по spec §4.3: FK `goal_id` с cascade delete, `weight` (check > 0, default 1),
`status` (ACTIVE/COMPLETED/ARCHIVED, default ACTIVE), индексы `(goal_id)` и `(goal_id, status)`.

AC:

- [x] entity/repository: `findAllByGoalIdOrderByCreatedAtAsc`,
      `findAllByGoalIdAndStatusOrderByCreatedAtAsc`, `findByIdAndUserId`, `findAllByUserId`
- [x] тесты: defaults, фильтрация по статусу, изоляция пользователей, каскадное удаление
- [x] `./mvnw test` — 34/34 зелёные

Зависит от: G001.

## [x] G003 — Task entity

`V5__create_tasks.sql` по spec §4.4: FK `user_id` и `area_id` с cascade delete, `task_type` (DEEP_WORK/LIGHT_WORK/ROUTINE),
`estimated_minutes` (> 0), `minimum_minutes` (> 0 и <= estimated_minutes), `scheduled_start`/`scheduled_end`,
`status` (TODO/IN_PROGRESS/COMPLETED/SKIPPED/CANCELLED/ARCHIVED), `priority` (LOW/MEDIUM/HIGH), `completed_at`,
индексы `(user_id)`, `(user_id, status)`, `(user_id, area_id)`, `(user_id, scheduled_start)`.

AC:

- [x] entity/repository: `findAllByUserIdOrderByCreatedAtDesc`, `findAllByUserIdAndStatusOrderByCreatedAtDesc`,
      `findAllByUserIdAndAreaIdOrderByCreatedAtDesc`, `findByIdAndUserId`, `findAllByUserIdAndScheduledStartBetweenOrderByScheduledStartAsc`
- [x] «minimum» не подаётся как normal: `minimum_minutes` четко отделен от `estimated_minutes` и валидируется на непревышение
- [x] тесты: defaults, валидация лимитов времени и расписания, фильтрация по статусу/области, окно планирования, каскадное удаление
- [x] `./mvnw test` — 40/40 зелёные

Зависит от: G002.

## [x] G004 — Goal CRUD

`/api/v1/goals` (GET list, POST, GET id, PATCH, DELETE/archive).

AC:

- [x] ownership на каждом методе: проверка `userId` через `CurrentUser` и `GoalRepository.findByIdAndUserId`
- [x] archive вместо hard delete по умолчанию: `DELETE /api/v1/goals/{id}` переводит статус в `ARCHIVED` (с поддержкой `?hard=true`)
- [x] валидация: `@NotBlank` на названии, проверка `target_date >= start_date`, централизованная обработка 400 и 404
- [x] тесты на чужой ресурс: попытка чтения/обновления/удаления чужой цели возвращает 404 (предотвращение утечки ID)
- [x] `./mvnw test` — 49/49 зелёные

Зависит от: G001.

## [x] G005 — Task CRUD

`/api/v1/tasks`: GET list (фильтры `?status`, `?areaId`), POST 201,
GET id, PATCH, DELETE (archive по умолчанию, `?hard=true`).

AC:

- [x] ownership: `CurrentUser.id()` + `findByIdAndUserId`; area проверяется
      через `AreaRepository.findByIdAndUserId` — чужая area → 404
- [x] частичный PATCH: COMPLETED выставляет `completed_at`, возврат из
      COMPLETED — очищает; `minimum ≤ estimated`, окно расписания валидны
      (domain-правила в `Task.update`, исключения → 400 `invalid_task`)
- [x] фильтры статуса и области; DTO `TaskResponse`, не entity
- [x] тесты (`TaskApiTest`, 12): CRUD, чужие ресурсы, чужая area, минуты,
      расписание, completedAt-переходы, сериализация DTO
- [x] `./mvnw test` — 61/61 зелёные
- [x] live smoke: 201/200/401, complete с completedAt, archive 204

Зависит от: G003.

## [x] T001 — Work session entity

`V6__create_work_sessions.sql` по spec §4.5: `tracking_method`
(TIMER/MANUAL/IMPORTED), `completion_status` (RUNNING/COMPLETED/ABANDONED),
`task_id` nullable (ручная сессия может быть без задачи), check-constraints
(duration > 0, ended ≥ started), индексы `(user_id, started_at)`,
`(user_id, task_id)`.

AC:

- [x] entity/repository: активная сессия, история, окно по датам, по задаче
- [x] `complete()` считает duration на entity из started/ended;
      `completeManual()` — end из duration; `abandon()` — без результата
- [x] тесты (7): RUNNING-defaults, активная сессия, консистентность duration,
      инвертированный end, manual-математика, окно, abandon
- [x] `./mvnw test` — 68/68 зелёные

Зависит от: G003.

## [x] T002 — Start session API

`POST /api/v1/work-sessions` (старт таймера).

AC:

- [x] активная сессия одна на пользователя; повторный старт → 409
      `session_already_active`
- [x] задача проверяется на принадлежность (`findByIdAndUserId`), чужая → 404;
      сессия без задачи разрешена
- [x] `started_at` выставляется сервером; `tracking_method = TIMER`
- [x] тесты (6): 401, 201 RUNNING-сессия, без задачи, 409 на второй старт,
      независимые сессии разных пользователей, чужая задача 404
- [x] `./mvnw test` — 74/74 зелёные

Зависит от: T001.

## [x] T003 — Complete session API

`POST /api/v1/work-sessions/{id}/complete` + `POST .../{id}/abandon` (иначе
правило «один активный таймер» запирает пользователя без выхода).

AC:

- [x] duration считается на сервере из started/ended; субминутная сессия
      округляется вверх до 1 минуты (`Math.max(1, floor)` — решение 2026-09-21)
- [x] `result_note` опционален; тело запроса опционально целиком (и для start)
- [x] флаг `completeTask`: true → задаче выставляется COMPLETED + completedAt;
      без флага задача остаётся открытой
- [x] повторный complete / complete чужой / несуществующей: 409/404
- [x] abandon: 204, сессия ABANDONED, слот таймера освобождается
- [x] тесты (16 в WorkSessionApiTest): complete/abandon, флаг, чужие, 401
- [x] `./mvnw test` — 84/84 зелёные
- [x] live smoke: complete/abandon/повторный старт без тела запроса

Зависит от: T002.

## [x] T004 — Manual session API

`POST /api/v1/work-sessions/manual` (ручная сессия: duration + result_note).

AC:

- [x] валидация: duration обязателен, 1..1440 мин (защита от опечаток единиц);
      `startedAt` опционален (default = now − duration), будущее — 400
- [x] `tracking_method = MANUAL`, статус сразу COMPLETED, end = start + duration
- [x] ручная сессия не требует отсутствия активного таймера (запись о прошлом,
      не бегущий таймер) — решение 2026-09-21
- [x] задача проверяется на принадлежность; тесты (7): 201 с явным/default
      стартом, 400 на duration/будущее, 404 чужая задача, параллельно с
      таймером, 401
- [x] `./mvnw test` — 91/91 зелёные

Зависит от: T003.

## [x] T005 — Skip reason API

Skip reason по spec §4.13 (enum) для task/habit.

AC:

- [x] enum `SkipReason` в `tracking.skipreason` (пакет по spec §17.2):
      NO_TIME/TIRED/TOO_HARD/DID_NOT_KNOW_WHAT_TO_DO/FORGOT/LOW_MOTIVATION/OTHER
- [x] `V7__add_task_skip_reason.sql`: колонка + check; пропуск не наказывает:
      только статус + причина, прогресс и Momentum не трогаются
- [x] `PATCH /tasks` с `status=SKIPPED` + `skipReason`; без причины — null;
      возврат из SKIPPED очищает причину; причина у SKIPPED обновляема отдельно
- [x] `GET /api/v1/skip-reasons` (code + label) для UI-пикера; требует auth
- [x] невалидное значение enum → 400 `invalid_request` (глобальный handler)
- [x] тот же enum переиспользуется в HB002 для habit entries
- [x] тесты (7): skip с/без причины, очистка при reopen, обновление причины,
      невалидное значение, список причин, 401
- [x] `./mvnw test` — 98/98 зелёные

Зависит от: G003.

## [x] HB001 — Habit entity

`V8__create_habits.sql` по spec v3.0 §4.6: `measurement_type`
(TIME/COUNT/BOOLEAN/OPTIONAL_RESULT), `frequency_type`
(DAILY/WEEKLY/TIMES_PER_WEEK/TIMES_PER_MONTH), `frequency_config` (jsonb),
`normal/minimum_target` (+ check `minimum <= normal`), `target_unit`
(MINUTES/HOURS/TASKS/TIMES), `preferred/avoid_time_windows` (jsonb),
`priority`, `active`.

AC:

- [x] entity/repository: активные, по area, ownership
- [x] `update()` для будущих правок (не переписывает историю — HB003)
- [x] тесты (4): defaults, JSONB roundtrip, active-фильтр + ownership,
      minimum ≤ normal (entity + DB-check)
- [x] `./mvnw test` — 102/102 зелёные

Зависит от: G002.

## [x] HB002 — Habit entry API

`V9__create_habit_entries.sql` по spec §4.7 (upsert-ключ
`(habit_id, local_date)`, статусы DONE/MINIMUM/SKIPPED, `skip_reason`).

AC:

- [x] `PUT /api/v1/habits/{id}/entries/{date}` — идемпотентный upsert
      (повторная запись перезаписывает день); `GET .../entries?from&to`
      (default — последние 30 дней)
- [x] уровень DONE/MINIMUM валидируется сервером против normal/minimum
      привычки; SKIPPED требует причину; причина только для SKIPPED
- [x] BOOLEAN/OPTIONAL_RESULT — без value; TIME/COUNT — value обязателен
- [x] дата — от клиента (mobile знает локальный день + офлайн-лог),
      будущее в таймзоне пользователя — 400; дневные границы — таймзона
      пользователя (решение 2026-09-21)
- [x] тесты (14): DONE/MINIMUM, upsert-перезапись, валидации уровней,
      SKIPPED-правила, BOOLEAN, будущее, чужая привычка, диапазон, 401
- [x] `./mvnw test` — 116/116 зелёные

Зависит от: HB001.

## [x] HB004 — Habit CRUD API

`GET/POST /api/v1/habits`, `GET/PATCH /api/v1/habits/{id}`, архивация через
`active=false`. Нужен для ручной конфигурации (§48.4), AI002/AI005 и UI.

AC:

- [x] ownership везде; area проверяется на принадлежность
- [x] валидация measurement/frequency/targets (+ minimum ≤ normal);
      JSONB-поля — синтаксическая проверка JSON, хранятся/отдаются как строки
- [x] DELETE архивирует (`active=false`), `?hard=true` — удаляет с каскадом
      на entries
- [x] тесты (12): CRUD, чужие ресурсы/area, валидации, фильтры active/areaId,
      сериализация DTO, сквозной flow «создать привычку → записать entry»
- [x] `./mvnw test` — 128/128 зелёные

Зависит от: HB001.

## [x] SCH001 — Schedule windows

`V10__create_schedule_windows.sql` по spec §4.8: `day_of_week` ISO 1–7,
`start/end_time`, `window_type` (DEEP_WORK/LIGHT_WORK/TRAINING/FLEXIBLE/REST),
`priority` (LOW/MEDIUM/HIGH), check-constraints, индекс `(user_id, day)`.

AC:

- [x] CRUD `/api/v1/schedule` (+ фильтр `?dayOfWeek`); DELETE — жёсткое
      удаление (окна — конфигурация, история не затрагивается)
- [x] окна одного дня не пересекаются (детерминированная проверка при
      create/update; решение 2026-09-21, AV001 может ослабить)
- [x] тесты (13): CRUD, пересечения (create/update), инвертированное время,
      неверный день, чужие окна, фильтры, 401, сериализация DTO
- [x] `./mvnw test` — 141/141 зелёные

Примечания:

- `day_of_week` — `int` в БД (smallint не прошёл Hibernate validate);
  расширенная семантика AVAILABLE/PREFERRED/AVOID/FIXED — в AV001.

Зависит от: A005.

### Открытые вопросы к владельцу продукта

- AI-провайдер для v3.0: DeepSeek API? ключ и лимиты (бюджет);
- использование health-данных в AI-промптах — только с отдельным согласием
  (spec §50.5).

Решено 2026-09-17:

- парольная политика: минимум 8 символов, без требований к составу;
- TTL: access 15 минут, refresh 30 дней;
- email-верификация: не нужна в MVP;
- rate limiting: in-memory на MVP, Redis-backed — в Phase 9.

---

# Version 3.0 — AI-assisted personalization (spec v3.0 §0.4, §46–§57)

Главный инвариант (spec §55.1):

```text
AI ПРЕДЛАГАЕТ → BACKEND ДЕТЕРМИНИРОВАННО ВАЛИДИРУЕТ → ПОЛЬЗОВАТЕЛЬ
ПОДТВЕРЖДАЕТ → ТОЛЬКО ЗАТЕМ МУТАЦИЯ ПЕРСИСТЕНТНЫХ ДАННЫХ
```

MVP scope — spec §53.1 (NL-создание привычек и доступности, structured
proposals, детерминированная валидация, подтверждение, NL-правки).
Отложено — spec §53.2. Провайдер AI скрыт за портом (§55); календарная
арифметика, recurrence и конфликты — только детерминированный код (§50.1).

## [x] PR001 — User profile & planning preferences

`V11__create_user_profiles.sql` + `GET/PATCH /api/v1/profile`.

AC:

- [x] отдельная таблица `user_profiles` 1:1 (identity отделён от профиля);
      поля §4.1A: display_name, planning_mode, preferred_feedback_style,
      default_session_lengths/minimum_effort (jsonb)
- [x] поля опциональны, онбординг не требует заполнения; timezone/locale
      остаются на `users` (не дублируются)
- [x] `planning_mode`/`feedback_style` — свободный varchar (словарь значений
      не зафиксирован в спеке; решение 2026-09-21); JSONB-поля — проверка
      синтаксиса, структура — позже
- [x] GET авто-создаёт пустой профиль (покрывает и регистрацию, и legacy);
      PATCH частичный; ownership — профиль всегда свой (CurrentUser)
- [x] тесты (6): 401, авто-создание, частичный PATCH, JSON-преференсы,
      невалидный JSON, очистка display_name
- [x] `./mvnw test` — 147/147 зелёные

Зависит от: A006.

## [x] AV001 — Availability model

`AvailabilityProfile`, `AvailabilityRule`, `FixedCommitment` (§46.4, §52);
семантика AVAILABLE / PREFERRED / AVOID / FIXED (§46.5); источник
(MANUAL / NATURAL_LANGUAGE / IMPORTED_CALENDAR / DERIVED_FROM_BEHAVIOR).
CRUD `/api/v1/availability`. `DERIVED_FROM_BEHAVIOR` — только advisory,
персистится лишь после подтверждения.

AC:

- [x] `V12__create_availability_rules.sql`: recurring-правила (день 1–7,
      AVAILABLE/PREFERRED/AVOID, source, active); `V13__create_fixed_commitments.sql`:
      разовые (date) или повторяющиеся (day_of_week) — строго одно из двух
- [x] перекрытия правил разрешены (preferred уточняет available — в отличие
      от SCH001); перекрытия проверяет детерминированный AI004
- [x] `DERIVED_FROM_BEHAVIOR` создаётся только неактивным; активация через
      PATCH = подтверждение (§47)
- [x] CRUD rules + commitments с ownership; фильтры дня/активности
- [x] тесты (12): CRUD, DERIVED-lifecycle, перекрытия, XOR date/day,
      переключение recurring↔one-off, ownership, 401
- [x] `./mvnw test` — 159/159 зелёные

Примечания:

- пакет `planning.availability` (рядом со `schedule`); energy_periods и
  one_off_exceptions как отдельные сущности отложены — энергия учитывается
  в скоринге AI004, разовые «занят» покрыты commitments;
- найден и исправлен баг слияния date/day при PATCH commitments.

Зависит от: SCH001.

## [x] HB003 — Habit revisions

`HabitRevision` (§52): version, changed_fields, previous/new values, source
(USER_UI / USER_NATURAL_LANGUAGE / AI_PROPOSAL_CONFIRMED / SYSTEM_MIGRATION).

AC:

- [x] `V14__create_habit_revisions.sql`: unique `(habit_id, version)`,
      `changed_fields text[]`, values — jsonb
- [x] каждый PATCH привычки пишет ревизию только при реальных изменениях
      (diff before/after); версии инкрементны; `GET /habits/{id}/revisions`
- [x] источник фиксируется (UI → USER_UI; AI005 передаст свои)
- [x] правка привычки не мутирует Habit Entries / Work Sessions — entries
      хранят значения на момент записи; тест historical integrity
- [x] тесты (6): diff-ревизия, no-change без ревизии, инкремент версий,
      неизменяемость entry, чужая привычка 404, 401
- [x] `./mvnw test` — 165/165 зелёные

Зависит от: HB002.

## [x] AI001 — PlanningModelProvider port + adapter

Порт `PlanningModelProvider` в application-слое, адаптер (DeepSeek) — в
infrastructure (§55). Domain потребляет только валидированные структуры,
не сырой текст. Ключ через env, без хардкода.

AC:

- [x] порт `PlanningModelProvider.generateStructuredJson(system, user)` в
      `integrations.ai`; провайдер подменяется в тестах
- [x] `DeepSeekPlanningModelProvider`: OpenAI-совместимый `/chat/completions`,
      `response_format json_object`, конфиг (`base-url`, `api-key`, `model`,
      timeouts) через `app.ai.deepseek.*`; без ключа — понятная ошибка при
      вызове, приложение стартует
- [x] ошибки провайдера → `AiProviderException` → 503 `ai_unavailable`
      (без утечки деталей)
- [x] тесты (5, чистые unit без Spring/Testcontainers): успех, нет ключа,
      500 провайдера, неверная форма ответа, не-JSON — через JDK HttpServer
- [x] `./mvnw test` — 170/170 зелёные

Примечания:

- adapter не вызывается из domain напрямую — только через порт;
- живой вызов к настоящему DeepSeek API не выполнялся (тратит баланс ключа);
  выполняется по готовности ключа в `.env`.

Зависит от: нет (инфраструктурный задел для AI002).

## [x] AI002 — NL habit proposal

`POST /api/v1/ai/habit-proposals`: свободный текст → schema-validated JSON
(§50.2) → валидация схемы → proposal (без мутации). Русский язык — first
(§48.2, §54.6). При невалидном ответе модели — понятная ошибка, не мутация.

AC:

- [x] `HabitProposalService`: промпт (RU-first, схема §50.2) → порт →
      ручной разбор JsonNode с точными ошибками → `HabitProposalResponse`
- [x] нормализация: enum case-insensitive; DAILY/WEEKLY → frequencyValue=1;
      TIME→MINUTES, COUNT→TASKS по умолчанию; minimum ≤ normal
- [x] `suggestedArea` матчится к area пользователя (exact → contains);
      несовпадение — warning, areaId null
- [x] proposals не персистятся (transient); подтверждение = клиент создаёт
      привычку через HB004 (решение 2026-09-21)
- [x] невалидный ответ модели → 422 `invalid_proposal` (не-JSON, null intent,
      неизвестный enum, нет frequency, min>normal)
- [x] `/api/v1/ai/**` под отдельным hourly rate limit (60/час, защита
      бюджета ключа) + 429-тест
- [x] тесты (9, fake-провайдер): RU-интент + match area, warning, 5×422,
      401, rate limit
- [x] `./mvnw test` — 179/179 зелёные

Примечания:

- живой вызов к DeepSeek не выполнялся (баланс ключа); проверка — по команде.

Зависит от: AI001.

## [x] AI003 — NL availability parse

`POST /api/v1/ai/availability-parse`: текст → available / preferred / avoid /
fixed → детерминированная валидация → proposal (§46.3–46.6).

AC:

- [x] парсинг RU-текста в окна ISO (день 1–7, время `HH:mm` 24ч);
      энергия/разовые пометки без времени — только в `constraints`
- [x] детерминированная валидация: день, формат времени, end > start,
      title обязателен для fixed; окно без конца не выдумывается —
      уходит в constraints (§54.5)
- [x] proposal не мутирует данные; отсутствующие категории — пустые массивы
- [x] тесты (8, fake-провайдер): RU-пример §54.1, constraints, неверные
      день/время/окно, defaults, не-JSON, 401
- [x] `./mvnw test` — 187/187 зелёные

Зависит от: AV001, AI001.

## [x] AI004 — Plan proposal

Детерминированный генератор candidate slots + rule-based scoring
(§46.8–46.10), `PlanProposal` + accept/reject (§51). AI объясняет
предложение, но не считает календарь (§46.9).

AC:

- [x] `V15__create_plan_proposals.sql`: habit snapshot, candidates (jsonb),
      explanation, warnings, expires_at (+7d), status
      PENDING/ACCEPTED/EDITED/REJECTED/EXPIRED
- [x] `POST /planning/proposals {habitId, weekStart?}`: usable =
      AVAILABLE∪PREFERRED − FIXED − AVOID − scheduled tasks; нарезка слотов
      (TIME→normalTarget, иначе 30 мин); лимит = частота привычки
- [x] скоринг только по объяснимым измерениям: preference_fit + spacing;
      energy/historical — позже с данными (AI006); total только для порядка,
      наружу — измерения + reasons
- [x] объяснение детерминированное (без вызова модели — дешевле, без
      галлюцинаций); accept создаёт scheduled Tasks; reject без мутации
- [x] accept — только PENDING + свежий + явный список слотов, иначе
      409/410/422; reject — PENDING/EXPIRED
- [x] тесты (13): генерация, fixed/avoid/scheduled исключены, preferred-boost,
      пустое окно + warning, accept/reject/double/expired/invalid, фильтры
- [x] `./mvnw test` — 200/200 зелёные

Примечания:

- найден и исправлен баг клиппинга конца интервала к началу суток;
- minimum в создаваемые tasks передаётся только для TIME-привычек
  (иначе смешение единиц);
- EDITED в схеме зарезервирован под AI005.

Зависит от: AI002, AI003.

## [x] AI005 — Change proposals (habit edits)

`POST /api/v1/ai/change-proposals` + confirm/reject (§50.4, §51):
NL-правка → diff → before/after snapshot → подтверждение → HabitRevision.

AC:

- [x] `V16__create_change_proposals.sql`: target/entity, requested_changes,
      validation_result, before/after snapshots, status
      PENDING/CONFIRMED/REJECTED
- [x] модель переводит NL-правку в `{"changes": {...}}` (whitelist 13 полей);
      детерминированная валидация типов/диапазонов/enum/area/JSON;
      невалидное → proposal с `valid=false`, не мутация
- [x] confirm — только PENDING + valid → `HabitService.updateHabit` с
      источником `AI_PROPOSAL_CONFIRMED` (ревизия пишется); иначе 422/409;
      reject — без мутации
- [x] тесты (7, fake-провайдер): diff без мутации + reject, confirm с
      ревизией AI-источника, invalid confirm, double confirm, чужая
      привычка, неподдерживаемый target
- [x] `./mvnw test` — 207/207 зелёные
- [x] live smoke пропущен осознанно (вызовы /ai тратят баланс ключа)

Зависит от: HB003, AI001.

## [x] AI006 — Adaptive suggestions

Stage B/C персонализации (§47): поведенческая статистика → подтверждаемая
подсказка; preference персистится только после подтверждения; target никогда
не понижается молча (§47.2); персональные подсказки — только при достаточной
выборке (analytics thresholds).

AC:

- [x] `V17__create_ai_suggestions.sql` + `GET /ai/suggestions`
      (пересчёт + дедупликация NEW) + accept/reject
- [x] анализатор Stage B: COMPLETED-сессии по area (через задачи), лучший
      3-часовой блок по будням; пороги: ≥10 сессий, доля ≥40%
- [x] accept → `AvailabilityRule` PREFERRED + `DERIVED_FROM_BEHAVIOR` active
      (подтверждение дано); защита от дублей (перекрытие ≥60 мин, dedupe NEW)
- [x] честные границы MVP: минуты приписаны часу старта; топ-1 блок на area;
      entry-статистика и energy — позже (AN006/AI004); target'ы не трогаем
- [x] тесты (8): генерация, дедупликация, accept с правилом, reject,
      порог, suppression существующим preferred, чужие, 401
- [x] `./mvnw test` — 215/215 зелёные

Зависит от: M-series, AN005 (частично покрыто собственными порогами;
полноценные бейзлайны — в AN005).

## Тесты v3.0 (spec §54)

parser / conflict / confirmation (нет мутации до подтверждения) /
historical integrity / hallucination (нет окон вне контекста) /
localization (ru, timezone-семантика).

Порядок выполнения: PR001 → AV001 → HB003 → AI001 → AI002/AI003 → AI004 →
AI005 → (AI006 после аналитики).

---

# Phase 4 — Momentum

## [x] M000 — Create `docs/analytics/momentum-spec.md`

Цель: зафиксировать формулу до кода (spec §37). **Требует решения владельца.**

Документ обязан определить: inputs, weights, normalization, caps,
minimum-day rules, recovery contribution, rolling trends, versioning,
examples, edge cases.

AC:

- [x] документ создан (`docs/analytics/momentum-spec.md`, алгоритм v1.0)
- [x] все 5 открытых решений утверждены владельцем 2026-09-21 (D1–D5)
- [x] пример из документа проверяется тестом в M001

Зависит от: Phase 1–3 (данные, на которых считается метрика).

## [x] M001 — Momentum calculator

AC:

- [x] `MomentumCalculator` строго по `momentum-spec.md v1.0`
- [x] веса/капы/пороги — в `app.momentum.*` (не в mobile, не захардкожены)
- [x] unit-тесты (6, без Spring): пример из документа (60), капы, пустой
      день, recovery-лестница, minimum через привычку, клампинг
- [x] `./mvnw test` — 221/221 зелёные

Примечания:

- recovery считается только в активный день (work>0 ИЛИ привычка ИЛИ
  задача); иначе 0 — так пустой день нового пользователя даёт 0;
- итог — округление суммы компонентов; кламп 0..100.

Зависит от: M000.

## [x] M002 — Daily snapshot

`momentum_snapshots` (spec §4.12) + `momentum_algorithm_version` +
фоновый расчёт (Spring scheduling) + тесты.

AC:

- [x] `V18__create_momentum_snapshots.sql`: score, work/tasks/habits,
      goal_coverage + active_goals (знаменатель для прозрачности),
      minimum_day, trend_7/14/30d, версия алгоритма, unique (user, date)
- [x] агрегация в таймзоне пользователя; сессии атрибутированы по started_at;
      цели — через задачи→area→goal; тренды — среднее по снапшотам + текущий
- [x] nightly job (01:00 UTC, вчерашний день каждого) + идемпотентный
      `computeSnapshot` (пересчёт не дублирует)
- [x] тесты (7): полный день (64), tz-атрибуция, тренды, идемпотентность,
      пустой день, recovery через streak, покрытие 2 целей
- [x] `./mvnw test` — 228/228 зелёные

Примечания:

- `trend_*` — `double precision` (Hibernate validate не принимает numeric);
- nightly job рассчитан на одного пользователя (Prague); multi-tz
  планирование — позже;
- streak для recovery ограничен окном 30 дней (дальше всё равно 0).

Зависит от: M001.

## [x] M003 — Trend calculations

7/14/30-day rolling average (spec §5.3).

AC:

- [x] `TrendCalculator` — чистый unit (без Spring): среднее последних N,
      окно больше данных — среднее по имеющимся, пусто — 0
- [x] регрессия «один плохой день»: 6×80 + 0 → 68.57 (тренд держится)
- [x] `MomentumSnapshotService` переведён на калькулятор (поведение
      идентично — тесты M002 не менялись)
- [x] `./mvnw test` — 232/232 зелёные

Зависит от: M002.

## [x] M004 — Streak calculation

Streak отдельно от Momentum (spec §5.4); переходы streak.

AC:

- [x] `StreakService.currentStreak`: серия активных дней до даты включительно;
      пропуск → 0; возврат → 1 (по momentum-spec §5)
- [x] общая активность дня вынесена в `progress.DailyActivityService`
      (переиспользуется снапшотами и streak; рефакторинг без изменения
      поведения — тесты M002 зелёные)
- [x] окно просмотра 366 дней (честная граница для долгоживущих серий)
- [x] тесты переходов (6): серия 3, сброс пропуском, возврат с 1,
      habit-only день, task-only день, пустая история
- [x] `./mvnw test` — 238/238 зелёные

Зависит от: M002.

## [x] M005 — Contribution heatmap data

API для heatmap по spec §12; метрика (Momentum или work effort) явно подписана.

AC:

- [x] `GET /api/v1/progress/heatmap?from&to&metric`: `MOMENTUM` (default)
      или `WORK_MINUTES`; метрика — первым полем ответа
- [x] ячейка дня: value + momentumScore + workMinutes + tasks + habits +
      minimumDay (null там, где нет снапшота)
- [x] диапазон default — 180 дней, max 366; `to` клампится к сегодня;
      сегодняшний день считается живьём (идемпотентно)
- [x] дни без снапшотов — 0 (история до M002 отсутствует как класс;
      nightly job покрывает будущее)
- [x] тесты (7): обе метрики, нули пропусков, default/max/inverted диапазоны, 401
- [x] `./mvnw test` — 245/245 зелёные

Зависит от: M002.

## [x] D001 — `GET /dashboard/today`

Сегодняшний план, Momentum, capacity-заготовка (spec §13.4).

AC:

- [x] DTO: date, momentum {score, weekChange, streak, trend7d}, todayTasks,
      activeSession?, capacity
- [x] todayTasks: запланированные на сегодня + IN_PROGRESS (без scheduled);
      COMPLETED/CANCELLED/ARCHIVED исключены
- [x] weekChange — всегда число (недельный снапшот бэкфиллится идемпотентно)
- [x] capacity — честная заглушка `UNKNOWN` (health-данных ещё нет, H-фаза)
- [x] dashboard — read-модель в `progress` (фасад, не домен); ownership
- [x] тесты (6): блоки ответа, weekChange, фильтры задач, активная сессия,
      null-сессия, 401
- [x] `./mvnw test` — 251/251 зелёные

Зависит от: T003, M003, SCH001.

## [x] D002 — `GET /progress/momentum`

Текущий Momentum + trend.

AC:

- [x] `GET /api/v1/progress/momentum`: живой пересчёт (score, breakdown
      4 компонентов, streak, trend7/14/30, weekChange, minimumDay, версия)
- [x] score/breakdown консистентны (один расчёт); тренды — снапшоты +
      живое значение; недельный снапшот бэкфиллится
- [x] Dashboard переведён на тот же сервис (единая семантика «текущего»)
- [x] тесты (3): полный разбор, пустой день, 401
- [x] `./mvnw test` — 254/254 зелёные

Зависит от: M003.

## [x] D003 — `GET /progress/history`

История для Progress/History экранов (spec §11).

AC:

- [x] `GET /api/v1/progress/history?range=` (THREE/SIX/TWELVE_MONTHS/ALL,
      default 3 месяца; ALL — от создания аккаунта)
- [x] totals: минуты, сессии, задачи, привычки, results с note
- [x] byArea с goal-контекстом + честный `null`-бакет для непривязанной
      активности; сортировка по минутам
- [x] baseline: средний продуктивный день первой половины vs второй
- [x] тесты (5): агрегация, baseline, фильтр диапазона, default, 401
- [x] `./mvnw test` — 259/259 зелёные

Зависит от: M005.

---

# Phase 5 — Dashboard UI

## [x] UI001 — Design tokens

Цвета, типографика, spacing, radius, elevation (spec §14).

AC:

- [x] `src/theme/`: палитры light/dark с семантическими именами
      (background/text/accent/status/momentum), шкала типографики
      (7 вариантов), spacing, radius, elevation
- [x] `ThemedText`/`ThemedView` переведены на токены
      (`variant` + `color`); шаблонный `constants/theme.ts` удалён,
      `global.css` подключается в `_layout`
- [x] raw hex только в `colors.ts`; тесты: паритет палитр, валидность hex,
      обязательные ключи, консистентность шкал
- [x] `lint` + `typecheck` + `test` (7/7) + `expo export` зелёные

Зависит от: P005.

## [x] UI002 — Typography + primitives

Базовые компоненты: Button, Input, Card, states (spec §14).

AC:

- [x] `src/components/ui/`: Button (primary/secondary/ghost, disabled,
      loading), TextField (label/error/focused/disabled), Card, Screen
      (SafeArea + maxWidth), Loading/Error/Empty views — всё на токенах,
      без raw-значений
- [x] тесты (9): варианты кнопок, disabled/loading, ошибки поля, card,
      состояния; `lint` + `typecheck` + `test` (16/16) + `expo export`
- [x] найдено ограничение RNTL 14 + React 19: один рендер на тест
      (зафиксировано в mobile README)

Зависит от: UI001.

## [x] UI003 — Navigation shell

4–5 табов, тема, states.

AC:

- [x] 5 табов (Today/Progress/Analytics/Goals/Profile); таб-бар на токенах
      (active = accent, inactive = textSecondary, фон + граница из темы)
- [x] плейсхолдеры переведены на `Screen` + `EmptyView` (состояния wired)
- [x] добавлен недостающий UI011 (Auth screens) — без него API недоступно
- [x] `lint` + `typecheck` + `test` (16/16) + `expo export` зелёные

Зависит от: UI001.

## [x] UI004 — Today screen

Иерархия по spec §13.4: Momentum → Today → Capacity → Start session.

AC:

- [x] экран Today на живых данных `GET /dashboard/today` (TanStack Query):
      приветствие, Momentum-карточка (score + неделя + streak отдельно),
      список задач дня, capacity-заглушка
- [x] старт сессии по задаче + стоп активной сессии (мутации с refetch);
      capacity UNKNOWN показан честно, без выдуманного HIGH
- [x] API-слой: `apiGet`/`apiPost` поверх `authedFetch` (401 → refresh → retry)
- [x] состояния: loading / error + retry / empty — через примитивы UI002
- [x] тесты (4, mocked fetch): рендер данных, empty, error + retry,
      старт сессии; `lint` + `typecheck` + `test` (31/31) + `expo export`
- [x] визуальная проверка отложена (Expo MCP недоступен) — UI008

Зависит от: D001, UI002, UI003, UI011.

## [x] UI005 — Momentum component

Отображение Momentum + trend + streak раздельно (ADR-003).

AC:

- [x] `MomentumCard` (score + неделя + streak + 7d avg раздельно) +
      `useMomentum` хук на `GET /progress/momentum`; цветовые bands
      (low <40 / medium <70 / high) из токенов
- [x] Today переведён на карточку (без дублей); без chart-библиотек —
      спарклайн отложен до UI-полировки
- [x] тесты (4): bands, рендер раздельных метрик, негативная неделя,
      хук; `lint` + `typecheck` + `test` (35/35) + `expo export`
- [x] поправка тестовой практики: RN-строки только внутри `<Text>`

Зависит от: D002, UI002.

## [x] UI006 — Progress screen

Heatmap + cumulative effort + goal progress (spec §13.5).

AC:

- [x] экран Progress: `MomentumCard` (reuse) + переключатель диапазона
      (3M/6M/1Y) + cumulative effort + heatmap + «Where time went»
- [x] heatmap на View-сетке (без chart-библиотек): GitHub-раскладка
      пн–вс, 4 уровня интенсивности, подпись метрики, tap по дню
      с деталями (spec §12)
- [x] хуки `useHistory` / `useHeatmap` на живых API; loading/error/empty
- [x] тесты (4): рендер блоков, tap-детали, смена диапазона (параметр
      запроса), ошибка; `lint` + `typecheck` + `test` (39/39) + export

Зависит от: D003, UI002.

## [x] UI007 — Analytics screen

Best days/hours, sleep ↔ productivity, skip reasons (spec §13.6).

AC:

- [x] backend: `GET /analytics/skip-reasons` (tasks + entries за 90 дней,
      сортировка по частоте) + тесты (3); backend 299/299
- [x] экран Analytics: неделя (total/change/best day/best time),
      suggestions, паттерны (humanized conditions + area titles),
      skip reasons, честный sleep-плейсхолдер
- [x] формулировки «observed association», без причинности
- [x] тесты (3); mobile `lint` + `typecheck` + `test` (49/49) + `expo export`

Зависит от: Phase 6 API.

## [x] UI008 — Goals screen

Иерархия Goal → Area → Task (spec §13.7); выполняется раньше UI007
(UI007 ждёт Phase 6 API).

AC:

- [x] backend: `GET /areas` (+ `?goalId`) и `GET /areas/{id}` с ownership
      (Area Read API не было в плане — добавлен как зависимость экрана);
      `area_not_found`, backend-тесты (5) — 264/264
- [x] экран Goals: раскрывающаяся иерархия, чекбокс выполнения задачи
      (PATCH + refetch)
- [x] `apiPatch` в мобильном клиенте; loading/error/empty состояния
- [x] тесты (4): иерархия, тоггл (PATCH вызван), empty, error;
      mobile `lint` + `typecheck` + `test` (43/43) + `expo export`

Зависит от: G004, G005, UI002.

## [x] UI009 — History

Список сессий/результатов.

AC:

- [x] backend: `GET /work-sessions?limit=` (новогоest-first, taskTitle
      join, лимит 1..200) + тесты (4); backend 268/268
- [x] экран History как вложенный маршрут таба Progress
      (`/(tabs)/progress/history`, без 6-го таба) + кнопка перехода
- [x] строки: задача/время/дuration/статус/→ result_note; loading/error/empty
- [x] тесты (3) + фикс: `expo-router` мокается в jest (не входит
      в transformIgnorePatterns)
- [x] mobile `lint` + `typecheck` + `test` (46/46) + `expo export`

Зависит от: T003, UI002.

## [x] UI010 — Loading / error / empty states

Единые состояния для всех экранов (spec §36).

AC:

- [x] аудит всех экранов: Today / Progress / Goals / History / Analytics /
      Auth-формы — везде loading + error (+retry) + empty
- [x] добавлен недостающий empty-state «No areas yet» в Goals
- [x] тест нового состояния; mobile `lint` + `typecheck` + `test` (50/50)
      + `expo export`

Зависит от: UI004–UI009.

## [x] UI011 — Auth screens

Login/register экраны: формы (RHF + Zod), хранение токенов (SecureStore),
авто-refresh через TanStack Query, редирект на табы после входа.
Без этого приложение не может получать данные API.
Выполняется раньше UI004 (зависимость данных).

AC:

- [x] `/(auth)/login`, `/(auth)/register`: RHF + Zod (email, пароль 8+),
      серверные ошибки, loading; timezone устройства — автоматически
- [x] токены в SecureStore; Zustand-стор (loading/signedIn/signedOut),
      restore при старте, logout с отзывом
- [x] `authedFetch`: Authorization + одиночный retry через refresh,
      провал refresh → signOut
- [x] маршруты regrouped: `(tabs)` + `(auth)`; gate с редиректами в корне
- [x] тесты (11): схемы, стор (restore/signIn/fail/signUp/signOut),
      refresh-retry; `lint` + `typecheck` + `test` (28/28) + `expo export`
- [x] README: `EXPO_PUBLIC_API_URL` для LAN-запуска

Зависит от: UI002.

## [x] UI012 — Profile screen

Таб Profile: displayName, planning preferences (read-only), Sign Out,
версия приложения. Без него из приложения нельзя выйти.

AC:

- [x] экран Profile: имя, planning mode / feedback style, Sign Out,
      версия из expo-config; loading/error
- [x] тесты (3): рендер, sign out меняет стор, ошибка;
      `lint` + `typecheck` + `test` (53/53) + `expo export`

Зависит от: UI002, PR001.

---

# Phase 6 — Analytics

## [x] AN001 — Weekly aggregation

AC:

- [x] `WeeklyReportService.report(userId, weekOffset)`: ISO-неделя пн–вс
      в таймзоне пользователя; totals (минуты/сессии/задачи/привычки);
      сравнение с прошлой неделей (workChangePercent, null без базы)
- [x] номер недели — ISO (`WeekFields.ISO`, не локаль сервера)
- [x] тесты (4): агрегация + сравнение, null-база, пустая неделя,
      weekOffset; `./mvnw test` — 272/272

Зависит от: Phase 4, Phase 1–3.

## [x] AN002 — Best-day calculation

AC:

- [x] `bestDay(userId, from, to)`: день с максимумом рабочих минут
      (поверх `DailyActivityService`); tie — самый ранний; пусто — null
- [x] тесты (3): максимум, tie-break, пустой диапазон
- [x] `./mvnw test` — 275/275 зелёные

Зависит от: AN001.

## [x] AN003 — Best-time calculation

AC:

- [x] `bestTime(userId, from, to)`: минуты раскладываются по часам суток
      (сессии режутся по часовым границам в таймзоне пользователя);
      самое загруженное окно 3 часа подряд; пусто — null
- [x] тесты (2): окно 13:00–16:00 на фикстуре, пустой диапазон
- [x] `./mvnw test` — 277/277 зелёные

Зависит от: AN001.

## [x] AN004 — Time allocation by area

AC:

- [x] `TimeAllocationService.allocation(userId, from, to)`: минуты/сессии/
      задачи по area с goal-контекстом, null-бакет для непривязанного,
      сортировка по минутам
- [x] `HistoryService` переведён на общий сервис (дубль убран;
      `HistoryApiTest` не менялся — рефакторинг доказан)
- [x] тесты (4): группировка, null-бакет, сортировка, пустой диапазон
- [x] `./mvnw test` — 281/281 зелёные

Зависит от: AN001.

## [x] AN005 — Baseline calculation

AC:

- [x] `BaselineService`: средний продуктивный день за 28 дней —
      знаменатель только активные дни (честно: «2h14m» среднего дня,
      а не размазанное по пропускам)
- [x] в ответе всегда: periodDays, activeDays, avg, total (sample size
      по skill analytics)
- [x] тесты (3): среднее по активным, пустая история, окно 28 дней
- [x] `./mvnw test` — 284/284 зелёные

Зависит от: AN001.

## [x] AN006 — X→Y pattern engine (со suppression выборок >= 10, strong >= 20)

AC:

- [x] детекторы: будни→минуты, часть дня→completion rate, area→completion;
      сравнение с остальной выборкой, порог эффекта 15%
- [x] suppression: <10 наблюдений — скрыто; ответ строго по spec §38
      (metric/condition/comparison/observations/periodDays/difference/
      «observed association»)
- [x] stateless, без общего состояния (синглтон-безопасность);
      найден и исправлен баг `removeAll` с дубликатами
- [x] тесты (5): детект, suppression малых/эффекта, daypart, пусто
- [x] `./mvnw test` — 289/289 зелёные

Зависит от: AN001.

## [x] AN007 — `GET /analytics/weekly`

AC:

- [x] `GET /api/v1/analytics/weekly?weekOffset=`: overview (spec §10.1),
      byArea (§10.2), bestDay (§10.3), bestTime (§10.4), realResults из
      result_note (§10.5), только strong-паттерны ≥20 (§10.6), baseline,
      максимум 3 рекомендации (§10.7)
- [x] рекомендации детерминированные (пустая неделя / просадка >20% /
      лучший день / лучшие часы); тексты нейтральные EN — на ревью
      копирайта в UI-фазе
- [x] тесты (4): полный отчёт, пустая неделя, просадка, 401
- [x] `./mvnw test` — 293/293 зелёные

Зависит от: AN001–AN006.

## [x] AN008 — `GET /analytics/patterns`

AC:

- [x] `GET /api/v1/analytics/patterns`: все детекты движка без фильтра
      силы (фильтр strong — в weekly); формат строго по spec §38
- [x] тесты (3): список паттернов, пустая история, 401
- [x] `./mvnw test` — 296/296 зелёные; **Phase 6 закрыта**

Зависит от: AN006.

AC для AN001–AN008: source data, calculation, sample size, period, baseline в
ответе; тесты на подавление малых выборок; формулировки «наблюдается связь».
Зависит от: Phase 4, Phase 1–3. Детализируется перед началом фазы.

---

# Phase 7 — Recovery

## [x] R001 — Recovery activation (пороги конфигурируемые)

AC:

- [x] `GET /api/v1/recovery/status`: reasons LOW_MOMENTUM (<40, 3 дня),
      BELOW_BASELINE, SKIPPED_TASKS (≥3 за 7 дней) — всё в `app.recovery.*`
- [x] guard от ложного срабатывания: LOW_MOMENTUM только при ≥3 активных
      днях за 30; BELOW — только при существующем baseline
- [x] BELOW_BASELINE сравнивает средние активных дней (а не неделю
      с дневной нормой — иначе редкие дни всегда «ниже»)
- [x] recovery вместо guilt: только флаг + причины, без наказаний
- [x] тесты (5): 401, новичок вне recovery, 3 правила по отдельности
- [x] `./mvnw test` — 304/304 зелёные

Зависит от: M003, AN005.

## [x] R002 — Recovery plan (minimum-day, 1–3 маленьких шага)

AC:

- [x] `GET /api/v1/recovery/plan`: до 3 активных TIME-привычек
      с minimumTarget → шаги + суммарные минуты (пример спеки §7.3)
- [x] без подходящих привычек — пустой план (mobile показывает fallback);
      COUNT/BOOLEAN — позже
- [x] тесты (3): лимит 3 + сумма, игнор без minimum, 401
- [x] `./mvnw test` — 307/307 зелёные

Зависит от: R001.

## [x] R003 — Recovery completion + возврат к normal

AC:

- [x] выход из recovery: minimum day сегодня (работа 60+ мин ИЛИ habit
      DONE/MINIMUM) → статус inactive, независимо от сигналов
- [x] проверка — по живым данным, а не по снапшоту (снапшот дня протухает
      внутри дня; найдено тестом)
- [x] тест: активен → minimum day → inactive + пустые reasons
- [x] `./mvnw test` — 308/308 зелёные; **Phase 7 закрыта**

Зависит от: R001.

Зависит от: M003, AN005. Детализируется перед началом фазы.

---

# Phase 8 — UI polish (redesign по `PPS_UI_REDESIGN_PLAN.md`)

Цель: визуальная трансформация без изменения продуктовой концепции
и бизнес-логики. Один акцент, тёмная тема слоями, типографика как иерархия,
три signature-концепта (Momentum, Contribution, Trajectory). Экраны — по
одному, порядок: Today → Progress → Goals → Analytics → Profile.
Проверка визуала — Expo Go (скриншоты от владельца).

## [x] UI200 — Redesign foundation

Токены и signature-компоненты поверх существующего `src/theme`
(расширять в его идиоме, второй системы не вводить).

AC:

- [x] `spacing.sm2 = 12` (аудит: `gap: 12` повторяется ~10 раз)
- [x] `typography.section` + `typography.hero` + `theme/motion.ts`
- [x] `MomentumView`: score + pace-метр из сегментов (не fitness-ring),
      trend, state, streak отдельно (Momentum != Streak)
- [x] `SectionLabel`, `Divider`; сырой hex/fontSize вне `src/theme` — 0
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные

Зависит от: UI006 (переиспользует MomentumCard до переезда Progress).

## [x] UI201 — Today redesign (план §9–§10, план v2 §8–§9)

Композиция: контекст → Momentum → capacity → NOW → LATER → план дня.
NOW доминирует, одно первичное действие. Без выдуманных данных:
capacity UNKNOWN — честно, прогресс дня — только из реальных полей DTO.
Паузы сессии нет в API — только Start/Stop.

AC:

- [x] приветствие → SectionLabel; задачи делятся на NOW (первая) / LATER
- [x] активная сессия — доминантный NOW-блок со Stop
- [x] состояния loading / error+retry / empty сохранены
- [x] empty-state по v2 §9: momentum 0 → «Your first session…» + рабочая
      кнопка Start first session (сессия без задачи, API разрешает);
      «+ Add something» не добавляем — в mobile нет создания задач,
      мёртвых кнопок не делаем
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем

Зависит от: UI200.

## [x] UI202 — Progress redesign (план §11, §7.2)

ContributionGraph как signature-компонент + TOTAL EFFORT + Trajectory.
Метрика heatmap явно подписана.

AC:

- [x] `ContributionGraph`: крупные ячейки, кольцо выбора акцентом,
      детали дня строками (Momentum/Focused/Tasks/Habits), пустое
      состояние роста; `MomentumCard` удалён (переезд на `MomentumView`)
- [x] TOTAL EFFORT hero + sessions/tasks/habits/results (results раньше
      не показывались, поле уже было в DTO)
- [x] WHERE TIME WENT строками с относительными барами (accentSoft),
      без карточек
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем

Зависит от: UI201.

## [x] UI203 — Goals redesign (план §12, §7.3)

Направление вместо списка; только честные числа (часы/сессии/задачи),
проценты — лишь на реальных измеримых основаниях.

Зависит от: UI202.

AC:

- [x] evidence-строка area: время/сессии/задачи за 3 месяца из history
      (подпись Last 3 months); без данных — честные counts задач/привычек
- [x] без процентов и «Current focus» (не из чего честно вывести —
      у задач нет расписания в DTO)
- [x] toggle задач, привычки, создание — без изменений
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем

## [x] UI204 — Analytics redesign (план §13)

По одному вопросу на визуализацию; формулировки «observed association»;
small-sample warnings.

Зависит от: UI203.

AC:

- [x] блоки-вопросы: When you work best (hero-окно), Your strongest day
      (день недели + минуты), Suggestions, Observed patterns строками,
      Skip reasons строками, честный sleep-плейсхолдер
- [x] learning-state (§19) вместо трёх «No data»: что появится и зачем
- [x] формулировки observed association без причинности — без изменений
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем

## [x] UI205 — Profile redesign (план §14)

«Моя система», не админка.

Дельта плана v2 §15–§16: экран Appearance — переключатель темы
System / Light / Dark (default System) + опционально Reduce motion.
Потребует theme-стор (Zustand) поверх `useColorScheme`; обе темы уже
используют одни токены/компоненты/акцент.

AC:

- [x] «Моя система»: identity + counts Goals/Habits + Planning + Sign out
- [x] Appearance: System/Light/Dark radio, default System, персист
      (SecureStore/localStorage), nav-тема следует выбору
- [x] `OptionRow` вынесен в shared (второе использование после log-формы)
- [x] Availability/Integrations не добавляем — экранов нет, мёртвых
      строк не делаем
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем

Зависит от: UI204.

## [x] UI206 — AI proposal + availability UI (план §15–§17)

Спокойный proposal-флоу: Accept/Edit, подтверждение перед применением.

AC:

- [x] AI habit: ввод → proposal (title/targets/area/warnings) → Create
      (только TIME с area) / Edit в ручную форму с префиллом; 422 —
      честная подсказка
- [x] AI availability: ввод → группы Available/Preferred/Avoid/Fixed +
      constraints → Save (rules/commitments с NATURAL_LANGUAGE);
      вход из Profile
- [x] AI edit привычки: propose → diff before→after → Confirm/Reject;
      invalid — только ошибки без confirm
- [x] без блёсток/магии: спокойные формулировки и лоадеры
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем (живой AI — с ключом)

Зависит от: UI205.

## [x] UI207 — Polish pass (план §18–§21)

Скелетоны, сдержанный motion (Reanimated, reduced motion), haptics на
ключевых действиях, пустые состояния с действием. Только после всех экранов.

AC:

- [x] `LoadingSkeleton` (статичный — спокойнее пульса, без риска jank;
      Reanimated в jest падает на `loadUnpackers`, зафиксировано) на 6
      экранах вместо полноэкранных спиннеров
- [x] haptics (`expo-haptics`): старт (commit), сохранения (success),
      skip/theme (commit/selection) — по одному на действие, только
      вместе с визуалом, с try/catch-обёрткой
- [x] mount-анимации осознанно отсутствуют (десятки открытий в день —
      гейт expo-animation: near-imperceptible or nothing)
- [x] empty CTA: History и Progress-areas ведут в ручной лог
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] визуальная проверка в Expo Go владельцем (ощутить haptics вживую)

Зависит от: UI206.

## [x] UI208 — Premium progress-system redesign

Существенная переработка визуальной композиции после ревью UI200–UI207:
Today → Session → Completion задают стандарт; затем Habit Detail, Progress,
Goals, Analytics и Profile. Продуктовая логика и API-контракты не меняются.

AC:

- [x] Momentum имеет живое signature-представление и компактный dormant-state
- [x] Today отвечает на «что сейчас» и визуально связывает действие с целью
- [x] Session/Completion дают immersive focus и честный contribution moment
- [x] populated/empty состояния Progress/Goals/Analytics/Profile не выглядят
      как набор одинаковых карточек
- [x] обе темы, loading/error/empty и базовая accessibility сохранены
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [x] выполнена визуальная проверка empty + populated состояния

Зависит от: UI207.

Зависит от: Phase 5. Не блокирует backend.

---

# Product Loop Restoration (план v3 §28)

Контекст: mobile использует ~30% backend-цикла (GET-экраны + start/stop
сессий + toggle задач). Habit CRUD (HB004), entries (HB002), skip (T005),
recovery (R001–R003), manual log (T004), result_note (T003) в backend
готовы, в mobile не используются. Привычки решено держать внутри
Goals/Today без нового таба (решение 2026-09-24).

Порядок — по плану v3 §28. После PL-серии — возврат к UI202+.

## [x] ACC001 — Amber accent system (решение 2026-09-24)

Смена teal → warm amber во всей mobile-системе. `momentumMedium`
переезжает на retired teal (иначе сольётся с акцентом). Контраст
проверить расчётом (текст ≥ 4.5, крупное/UI ≥ 3.0).

AC:

- [x] `accentPrimary/accentSoft/accentContrast` в обеих темах;
      сырой hex только в `colors.ts`
- [x] momentum bands: low grey, medium teal, high green — семантики
      с акцентом не пересекаются
- [x] `statusWarning` уведён в burnt orange (иначе сливался с акцентом 1.02)
- [x] контраст-тест в `tokens.test.ts` (accent↔surface/fill ≥ 4.5)
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные
- [ ] скриншоты обеих тем от владельца

## [ ] PL001 — Navigation audit close-out

Артефакт `progress/...` в коде не воспроизводится: табы чистые, заголовки
скрыты, у History свой заголовок. Нужен скриншот владельца с местом артефакта.
С 2026-10 вкладки другие: Сегодня · Статистика · «+» · Календарь · Прогресс
(spec §13.3 v3.2); Goals/Profile/Analytics — скрытые маршруты.

AC:

- [ ] владелец прислал скриншот ИЛИ подтверждено отсутствие артефакта
- [ ] найденный артефакт удалён, видимых route-имён нет

## [x] PL002 — Goal creation UI

Кнопка создания на экране Goals → минимальная форма → `POST /goals`.

AC:

- [x] `+ Create goal` в шапке и в empty-state: title (обязательно),
      description опционально; серверные 400 показаны под формой
- [x] после создания — back к списку с refetch (`useCreateGoal`)
- [x] тесты: успех POST (payload + invalidate), валидация пустого title,
      400, навигация `push('/goals/new')`
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные

Зависит от: G004 (backend готов).

## [x] PL003 — Habit list + create/edit/archive UI

Секция привычек внутри Goals (по area, `GET /habits?areaId=`).

AC:

- [x] привычки area в Goals (`GET /habits?areaId=&active=true`); `+ Add habit`
- [x] create TIME/DAILY/MINUTES (title + normal/minimum, min ≤ normal);
      COUNT/BOOLEAN — позже
- [x] edit title/targets + archive (`PATCH active:false`); смена area
      при правке — позже
- [x] тесты: create payload, min>normal, save PATCH, archive PATCH
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные

Зависит от: PL002, HB004 (backend готов).

## [x] PL004 — Timer association + result + manual log

Привязка таймера к системе + `result_note` при завершении + ручной лог.
Открытый вопрос: связь сессии с привычкой (см. ниже).

AC:

- [x] Stop ведёт на экран завершения: опциональный result, Save
      (complete с note), Discard (abandon)
- [x] `+ Log work` (Today + History): habit/task radio, duration 1..1440,
      optional result → `POST /work-sessions/manual`
- [x] MANUAL-сессии видны в History с меткой (resultNote уже был)
- [x] тесты: complete payload, abandon, manual payload, диапазон duration,
      навигация Stop, метка Manual
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные

Зависит от: PL003, T003–T004, T006 (backend готов).

Открытый вопрос (требует решения владельца, меняет доменную модель):

```text
Вариант A: habit_id в work_sessions (nullable FK, миграция) — сессия
           хранит habit_id/task_id, история привычки строится точно.
           Требует правки spec §4.5.
Вариант B: без схемы — старт по привычке = сессия без задачи + отдельная
           запись entry; связь только по времени (нечёткая история).
```

Решение 2026-09-24: вариант A.

## [x] T006 — habit_id в work sessions (backend)

Связь сессии с привычкой по варианту A: nullable FK `habit_id`,
ownership через habit пользователя, `POST /work-sessions` принимает
`habitId`, правка spec §4.5 + миграция Flyway.

AC:

- [x] spec §4.5 дополнен полем `habit_id` (nullable)
- [x] миграция `V19`: FK на habits (cascade), индекс `(user_id, habit_id)`
- [x] старт/manual с чужим habit → 404 `habit_not_found`; без habit — ок
- [x] `./mvnw test` — 316/316 зелёные
- [x] live smoke: start 201 + habitId, manual 201, foreign 404, abandon 204

Зависит от: HB004, T002.

## [x] PL005 — Skip flow + recovery card

Skip с причиной (T005/HB002) + карточка recovery на Today (R001/R002).

AC:

- [x] задача: Skip → пикер причин (`GET /skip-reasons`) → `PATCH SKIPPED`;
      SKIPPED → reopen (TODO, причина очищается backend); честный текст
      «progress intact, momentum восстановится»
- [x] Today показывает recovery-карточку при активном статусе + план
      minimum-day; старт шага = сессия с habitId (T006)
- [x] skip привычек (entries) — позже, вместе с экраном истории привычки
- [x] тесты: skip payload, reopen, recovery active/inactive + habitId-старт
- [x] `lint` + `typecheck` + `test` + `expo export` зелёные

Зависит от: PL004, T005, R001–R003, T006.

---

# Adaptive Planning redesign (приоритет 2026-09-30)

Текущее явное направление продукта: PPS — execution-first adaptive planning
system. Существующие Goals, Habits, Tasks, WorkSession, Momentum, Recovery,
analytics и proposal persistence переиспользуются; silent AI mutations,
streak-first framing и отдельный competing execution domain запрещены.

## [x] APS001 — Information architecture + navigation shell

AC:

- [x] аудит существующих экранов, маршрутов, WorkSession, planning API и
      миграционных рисков зафиксирован в рабочем журнале задачи
- [x] Figma source of truth: dark-first shell, семантические токены, reusable
      bottom navigation, Today и Quick Add reference frames
- [x] нижняя навигация: Today / Statistics / center Quick Add / Calendar /
      Progress; Goals, Profile и legacy Analytics не являются табами
- [x] Calendar использует существующий deterministic PlanningView и
      WorkSession start flow, без нового calendar/execution domain
- [x] Quick Add открывается как modal/form sheet; только рабочие действия,
      включая Start Focus, Schedule Focus, Add Task, Add Calendar Event, Ask PPS
- [x] RU/EN copy, accessibility labels, touch targets и safe-area layout
- [x] navigation/quick-add tests, lint, typecheck, mobile tests и web export зелёные

## [x] APS002 — Shared dark-first design system

AC:

- [x] dark palette синхронизирована с Figma semantic variables: near-black
      surfaces, neutral text и один blue accent; semantic status colors отделены
- [x] light theme остаётся полноценной совместимой темой с проверенным contrast
- [x] typography, spacing, radius и elevation централизованы в theme tokens;
      amber glow удалён, gradients не используются
- [x] общие `Card`, `Button` и `Chip` нормализованы; добавлены переиспользуемые
      `ActionRow` и `SheetScreen`, применённые в Quick Add, task sheet и Profile
- [x] token/component tests, lint, typecheck, full mobile tests, Expo Web export и
      visual QA dark/light зелёные

## [x] APS003 — Focus Session execution flow

AC:

- [x] существующий `WorkSession` расширен через Flyway v22, без
      параллельного execution domain
- [x] Simple и Pomodoro (25/5/15/4 по умолчанию) с настраиваемыми
      длительностями, pause/resume и deterministic work/break phase state
- [x] immediate start и start из запланированной task; optional task/habit
      link, title и planned duration сохраняются
- [x] активный countdown/elapsed timer, циклы, skip/start break и focused
      duration без pause/break time
- [x] completion result и Focus metadata доступны в history; RU/EN copy
- [x] backend verify (329 tests), mobile lint/typecheck/full tests (138 tests),
      Expo Web export и visual e2e QA зелёные

## [x] APS004 — Today execution-first redesign

AC: Now/Next/Later, prominent current action, recovery-aware replanning,
quick-start focus, existing empty/loading/error states preserved.

- [x] Now выводит активную Focus session либо главное действие дня с прямым
      quick-start; Next и Later отделены визуально и используют существующий
      deterministic PlanningView
- [x] recovery-aware карточка сохранена до начала сессии; незапланированные
      задачи вынесены в Needs a time с ручным переходом к выбору времени
- [x] выполненные сегодня задачи остаются видимыми в спокойном Completed-блоке;
      completion Focus session умеет явно завершить связанную задачу
- [x] empty/loading/error states и RU/EN copy сохранены; ISO timestamps в Later
      форматируются в timezone устройства вместо среза строки
- [x] backend verify (329 tests), mobile lint/typecheck/full tests (142 tests),
      Expo Web export и mobile-viewport visual QA зелёные

## [x] APS005 — Calendar day/week product surface

AC: permanent tab, day/week priority, fixed/flexible/free windows, proposal
preview/edit/apply-selected/reject, deterministic conflicts and manual control.

- [x] permanent Calendar tab открывается в mobile-first Day view: вертикальная
      time axis, сильный current-time indicator, навигация по дням и отдельные
      fixed/flexible/free blocks
- [x] Week view показывает семь компактных day summaries и переводит выбранный
      день обратно в Day; month/external calendar sync не добавлялись
- [x] ручные schedule/move/unschedule, fixed commitments и availability entry
      сохранены рядом с календарём
- [x] proposal card поддерживает preview, edit даты/времени, выбор слотов,
      Apply selected, Apply all и Reject; до явного apply schedule не меняется
- [x] accept повторно детерминированно проверяет availability, live conflicts,
      межслотовые пересечения и сохранение длительности отредактированного слота
- [x] API contract документирован; backend verify (332 tests), mobile
      lint/typecheck/full tests (147 tests), Expo Web export и mobile-viewport
      visual/e2e QA зелёные

## [x] APS006 — AI planning workflow

AC: AI returns structured proposals only; backend deterministic validation;
user preview/edit/confirm; no silent mutations or invented availability.

- [x] Calendar primary action opens a RU/EN natural-language Day/Week workflow;
      AI matches only IDs from active habits that still need time in that horizon
- [x] model output is strict JSON and rejects empty, malformed, duplicated,
      inactive or foreign habit selections instead of inventing/falling back
- [x] selected habits are passed to the existing deterministic proposal engine;
      model never supplies calendar dates/times, duration, recurrence or metrics
- [x] proposal preview reuses edit, select, Apply selected/all and Reject;
      schedule mutation happens only through the existing confirmed accept path
- [x] API contract documents prompt-context discipline and no-silent-mutation
      boundary; backend integration and mobile interaction tests cover it
- [x] backend verify (338 tests), mobile lint/typecheck/full tests (149 tests),
      Expo Web export and 390×844 visual QA (input/loading/error states) green

## [x] APS007 — Statistics insight layer

AC: weekly output, focus minutes, consistency, missed blocks, time-of-day and
lightweight correlations with small-sample suppression and no causal claims.

- [x] weekly report exposes focused minutes, sessions, completed tasks, logged
      habits and user-authored result notes without synthesizing outcomes
- [x] weekly rhythm reuses the approved Momentum active-day definition and
      shows active days out of seven instead of introducing a competing score
- [x] scheduled, completed and missed task blocks are counted deterministically;
      future open blocks are never marked missed
- [x] best day/time stay suppressed below 10 active days; lightweight patterns
      retain observation/effect thresholds and explicit non-causal wording
- [x] RU/EN copy, loading/error/evidence-empty states and progress accessibility
      are covered by component tests and the analytics API contract
- [x] backend verify (339 tests), mobile lint/typecheck/full tests (150 tests),
      Expo Web export and populated 390×844 visual QA green

## [x] APS008 — Progress hierarchy

AC: goal → habit/task → sessions/results, milestones, profile/settings entry,
Momentum remains an adaptive trend and never becomes a streak replacement.

- [x] Progress groups recorded three-month evidence by goal and opens the full
      goal → direct habit/area task → completed session/result hierarchy
- [x] task-linked sessions resolve their goal through the task area; direct-goal
      habit allocations remain separate instead of collapsing into a null bucket
- [x] milestones are recent user-authored result notes only; no completion
      thresholds, badges or inferred outcomes are invented
- [x] upcoming scheduled work and recent completed activity are visible in goal
      details, with explicit loading/error/empty states
- [x] profile/settings is reachable from the Progress header; Momentum remains a
      separately labelled adaptive trend beside accumulated historical evidence
- [x] progress API contract, RU/EN copy and component/integration tests cover the
      hierarchy and navigation behavior
- [x] backend verify (341 tests), mobile lint/typecheck/full tests (151 tests),
      Expo Web export and populated 390×844 visual QA green

## [-] APS009 — QA, accessibility and release verification

Отменена как release gate 2026-10-11: auth/account-based runtime заменён
явным решением владельца на accountless local-first architecture. Выполненные
проверки ниже сохранены как regression evidence; незавершённая native/release QA
перенесена в LF010 после миграции.

AC: iPhone/Android sizes, keyboard/safe areas, RU/EN, loading/error/empty,
motion/reduced-motion, Expo visual scenarios, backend/mobile/CI green.

- [x] mobile lint, typecheck, 39 suites / 159 tests, Expo Doctor 21/21 and
      56-route Web export green on the current tree
- [x] automated accessibility contracts cover safe areas, keyboard reachability,
      48dp targets, expanded compact hit areas and system reduced motion
- [x] auth-shell web smoke green at 375×667, 390×844 and 412×915 in EN/RU,
      light/dark and reduced-motion contexts; evidence in
      `docs/qa/release-verification.md`
- [ ] authenticated scenarios A–T and native iOS/Android evidence
- [x] backend `verify` green on Java 25 with Docker/Testcontainers: 342 tests,
      PostgreSQL 18 and all 22 Flyway migrations; executable JAR built
- [-] release commit/CI for the account-based runtime superseded by LF001–LF010

---

# PPS Calendar / Planning Engine (приоритет 2026-09-28)

## [x] CAL001 — Audit existing planning domain

Переиспользованы `availability_rules`, `fixed_commitments`, `tasks.scheduled_*`,
`plan_proposals`, Recovery и WorkSession. Отдельный calendar domain/table не
создавался; внешний calendar sync исключён.

## [x] CAL002 — Deterministic constraint engine + calendar API

AC: usable free windows, fixed/task collision checks, timezone-aware local date,
manual schedule/move/unschedule, habit-linked scheduled tasks, normal/minimum
fit, ownership через user-scoped repositories, Flyway V21, focused tests.

## [x] CAL003 — Mobile Today / Week planner

AC: пять табов сохранены; Today/Week внутри Today; timeline различает fixed,
flexible и available; Needs a time; ручное scheduling/move/unschedule; создание
разового fixed commitment; loading/error/empty states.

## [~] CAL004 — Proposal UX + Recovery/edge QA

Реализованы Plan my day, Build my week, Replan today, explicit Apply/Reject,
apply-selected/edit proposal UX, minimum fallback и Recovery-aware
duration/count. Planning UI локализован на русский и английский; язык устройства
используется при первом запуске, ручной выбор сохраняется в профиле.

- [x] Missed-action shortcuts (решение владельца 2026-10-16, «Журнал решений»):
      блок «Пропущено» на «Сегодня» — «Позже сегодня · время», «Завтра ·
      время», «Сделать минимум», «Пропустить»; время из
      `earliestSlot`/`canPlace`, перенос перепроверяется `scheduleAction`;
      записанная работа снимает «пропуск»; пропущенное не попадает в
      «Сейчас/Далее/Позже». Тесты: движок, правила пропуска, экран (EN/RU
      переводы). Web: RU dark 375 и EN light 320 — `docs/qa/cal004-web-*.png`,
      аудит вёрстки без замечаний.
- [ ] Full visual QA scenarios A–L через Expo на устройстве (владелец).

---

# Local-first migration (приоритет 2026-10-11)

Решение владельца: PPS не использует аккаунт, email, пароль, cloud sync или
remote database как product source of truth. Приложение задаёт вопросы для
персонализации и работает с device-local данными; перенос/восстановление — через
явный export/import. Архитектурное решение: `ADR-010`.

## [x] LF001 — Зафиксировать accountless local-first architecture

AC:

- [x] спецификация v3.1 явно отменяет account/email/JWT/cloud-sync требования
- [x] device-local database определена как source of truth; native target —
      SQLite с версионируемыми миграциями
- [x] определены local workspace, onboarding, backup/import и delete-data
      boundaries
- [x] сохранён AI-инвариант; provider key не попадает в mobile, optional relay
      stateless и не хранит product data
- [x] описана поэтапная миграция без Big Bang удаления рабочего backend
- [x] APS009 и production backlog согласованы с новым направлением

## [x] LF002 — Local database foundation + repository ports

AC:

- [x] добавлен совместимый с Expo SDK 57 `expo-sqlite ~57.0.4`
- [x] bootstrap включает WAL, foreign keys и ordered transactional migrations
- [x] schema v1 хранит single local workspace и editable local profile
- [x] typed workspace repository имеет Expo SQLite adapter и deterministic
      in-memory adapter; SQL values parameterized
- [x] migration history проверяется на порядок, gaps, name drift и future schema;
      failed migration откатывается
- [x] full mobile lint/typecheck и 43 suites / 168 tests зелёные;
      `expo install --check` подтверждает local SDK dependency map

## [x] LF003 — Local goals, areas, tasks, habits and availability

AC:

- [x] local schema v2 хранит goals, areas, tasks, habits, availability rules и
      fixed commitments с foreign keys, checks и query indexes
- [x] typed repository contracts реализованы для Expo SQLite и deterministic
      in-memory adapter; все значения SQL передаются parameters
- [x] create/edit/archive, task complete/reopen, filters и one-off/recurring
      commitments работают без сети
- [x] общая validation сохраняет date/time, duration, minimum ≤ normal,
      relationship и single-workspace invariants до записи
- [x] реальный Node SQLite integration test выполняет полный offline round-trip
- [x] full mobile lint/typecheck, SDK dependency check и 45 suites / 172 tests
      зелёные

## [x] LF004 — Local tracking and history

AC: work sessions, habit entries, result notes and skip reasons persist locally;
timer/manual/complete/abandon/history flows work offline; historical records
remain immutable when plans or habits are edited.

- [x] Today, focus setup, running/Pomodoro timer, finish/discard, manual log,
      habit done/minimum/skip, task skip/reopen/toggle, goal/habit/task
      creation and habit edit read and write the device SQLite through
      repository ports; no tracking flow calls the network
- [x] local read models replace `/dashboard/today` and `/progress/history`
      (timezone-aware day boundaries, area/goal allocation, baseline); Today
      Momentum comes from the deterministic local engine (momentum-spec v1.0)
- [x] schema v4 adds `local_habit_revisions`: every real habit edit writes a
      versioned diff with source; entries and session title snapshots are
      never rewritten; task status keeps `completedAt`/`skipReason` consistent
      and skip reasons are validated against the fixed vocabulary
- [x] screen tests run on real in-memory SQLite (`node:sqlite`) with the
      network disabled by default; upgrade from schema v3 keeps history
- [x] mobile lint, typecheck and 49 suites / 195 tests green

## [x] LF005 — Local Momentum, recovery, progress and analytics

AC: approved Momentum formula, streak, recovery, progress hierarchy, weekly
aggregation and small-sample suppression run deterministically over local data;
timezone boundaries and existing evidence contracts remain green.

- [x] Momentum v1.0 detail (breakdown, week change, 7/14/30-day trends), streak
      and contribution heatmap (MOMENTUM/WORK_MINUTES, 180-day default,
      366-day cap) computed on-device; reproduces the momentum-spec example
- [x] weekly report (totals, change, area allocation, rhythm with missed
      blocks, real results, best day/time, recommendations), personal
      baseline, patterns and 90-day skip reasons run over local SQLite
- [x] small-sample suppression kept: patterns need ≥10 observations and ≥15%
      effect (weekly report repeats only ≥20), insights wait for ≥10 active
      days; wording stays “observed association”
- [x] Recovery status/plan (low momentum with history, below baseline,
      skipped tasks; minimum-target habit plan) is local and quiet once the
      minimum day is kept
- [x] workspace-timezone day boundaries and DST covered by tests; Progress,
      Statistics and Recovery screens make no network calls
- [x] mobile lint, typecheck and 51 suites / 205 tests green

## [x] LF006 — Local planning engine and AI proposal boundary

AC: availability, recurrence, candidate slots and conflicts are validated
on-device; AI remains optional and returns structured proposals only; explicit
confirm/edit/reject controls all mutations; offline manual planning works.

Промежуточный checkpoint (2026-10-12; задача не закрыта):

- [x] Calendar, manual scheduling and deterministic 1–7-day proposals use
      local repositories; AVAILABLE is a hard constraint, PREFERRED a soft
      overlay; conflicts, existing occurrences, past slots and workspace
      timezone are checked on-device
- [x] Confirmed schedule and parsed availability batches are atomic;
      proposal replay, stale habit configuration and invalid edited dates
      are rejected; pending/rejected proposals do not write product data
- [x] Optional structured-model port and HTTPS stateless relay adapter;
      no provider key in the client; minimal context and network disclosure
- [x] Targeted verification: 12 suites / 64 tests and TypeScript passed
  - [x] Preserve measurement type and recurrence through AI habit Create/Edit,
      including habits without a goal/area
  - [x] Validate the complete habit-change configuration and window elements,
      not only individual field types
  - [x] Complete field editing and explicit Reject in availability/habit flows
  - [x] Full regression: 54 suites / 256 tests, lint, TypeScript and Web export
  - [x] Browser QA after LF007: manual availability, local habit/calendar and
        persistence checked at 390×844. AI proposal edit/reject and atomic apply
        covered by SQLite/component tests; no paid provider call made.
        Native release scenarios remain in LF010.

## [x] LF007 — Replace auth gate with local onboarding

AC: login/register/token gate removed from target navigation; optional and
skippable RU/EN personalization questions create/edit the local profile and seed
local goals/preferences; clean install and returning-user routes are tested; no
email/account copy remains.

- [x] Launch gate reads SQLite workspace, not tokens; legacy auth routes guarded
      out. Local open errors show Retry without resetting data.
- [x] Two optional RU/EN steps with Skip; explicit name, goal, session lengths,
      planning/feedback preferences and timezone. Blank answers stay unset.
- [x] Profile, locale and preferences use local repositories. Answers are editable;
      seeded goal title/description can be edited without changing links/history.
- [x] Clean/returning launch, Skip, RU/EN, validation, retries and edits tested;
      57 suites / 268 tests, lint and TypeScript green. Web export and Android/iOS
      JS exports green (not native binary/device QA).
- [x] Browser smoke: 390×844 questions, confirm → Today, reload → Today, seeded
      goal/profile preferences and edits, manual availability and calendar.
      Evidence: `docs/qa/local-first-lf007.md`.
- [ ] Native iOS/Android release checks remain in LF010; removal of legacy source
      files/token storage remains in LF009 (not exposed by target navigation).

## [x] LF008 — Versioned export/import backup

AC: self-contained versioned JSON export; preview and schema validation before
full restore; explicit replacement confirmation; transactional import leaves
current data intact on failure; no secrets/caches exported; Settings exposes
export/import/delete local data.

- [x] Strict versioned JSON + SHA-256 / per-table counts; all nine product
      tables, profile/language/timezone/appearance and historical IDs retained.
- [x] File preview and explicit unchecked acknowledgement; full replacement,
      transactional rollback, active-session guard and fresh reset onboarding.
- [x] Secrets, unrelated tables and transient caches excluded by allowlist.
- [x] Full 59-suite / 298-test mobile pass plus 6 native file-adapter tests;
      ESLint / TypeScript, web and Android/iOS JS exports pass. Browser export
      and 390×844 RU confirmation/cancel verified. Evidence:
      `docs/qa/local-first-lf008.md`; device/share-sheet release QA stays LF010.

## [x] LF009 — Retire account/server persistence surfaces

AC: unused auth UI, token storage, API adapters and account copy removed only
after feature repositories are local; backend/PostgreSQL/Railway removed from
required runtime and CI gates; any retained AI relay has no product database.

- [x] Removed login/register routes, auth store/validation/token read-write storage,
      remote product fetch/config adapters, unused remote profile DTO and auth copy.
      Delete-only credential cleanup retries at launch, preserving local product data.
- [x] Automatic CI is mobile-only; retained backend/image checks are manual-only.
      Compose services explicitly use `legacy`; README / environment templates /
      Railway guidance reflect v3.1 without deleting existing infrastructure/data.
- [x] Only optional product network adapter is the stateless structured AI port.
      Architecture regression tests enforce this boundary and CI separation.
- [x] 58 suites / 297 tests, full ESLint / TypeScript, web + Android/iOS JS exports
      pass; existing 4177 workspace survives browser update. Evidence:
      `docs/qa/local-first-lf009.md`. Authenticated remote CI remains release QA.

## [~] LF010 — Local-first release QA

AC: clean-install onboarding, restart/offline persistence, migrations,
export/restore/delete, RU/EN, accessibility, native iOS/Android and failure
recovery verified; mobile build/tests/CI green; release evidence updated.

- [ ] Native device/system picker/share-sheet checks; JS exports are not APK/IPA.
- [x] Critical `shell-quote` GHSA-pqg4-j6r4-53mv fixed by compatible 1.12.0
      lockfile update; recommended Expo 57 patch versions aligned; CI checks
      critical advisories without suppressing the rest of the audit report.
- [x] Host file-backed SQLite QA: close/reopen onboarding, plan, running/paused
      timer and progress; restore/reset persistence; rollback/retry migrations
      and mid-restore writes. No network/product metric changes.
- [x] Automated RU/EN destructive-confirmation accessibility and cancel semantics.
- [x] Android Expo Go first-launch personalization confirmed by the owner
      (2026-10-13); full native lifecycle/picker/accessibility remains open.
- [x] Authenticated GitHub CI for LF009 (`5bc5004`, run 38265990539) is green,
      mobile-only. Branch metadata reports protection disabled / no required
      contexts. Detailed protection/ruleset endpoints are not accessible to the
      integration; repository settings were not modified.
- [x] Final LF010 checkpoint commit CI passes after push: `5cf61bf`
      (run 38293332558) and current `main` `5778c06` (run 38866268539), all
      mobile steps green. Runs cancelled on 2026-10-15 were superseded by the
      next push (`cancel-in-progress`); every later run is green.
- [ ] Review remaining high/moderate dependency advisories before release;
      several upstream leaf packages have no published fixed release. No
      incompatible SDK downgrade, forced override or silent risk acceptance.

Checkpoint evidence and exact device checks: `docs/qa/local-first-lf010.md`.
LF010 is not marked complete until the outstanding native/release criteria pass.

# UX audit 2026-10 (приоритет 2026-10-14)

Основание: аудит глазами пользователя от 2026-10-13 (web 375×812) и решения
владельца от 2026-10-14: «Трек» вместо цели/area, Momentum v1.1, AI скрыт без
relay, частота и тип привычек в ручной форме (spec §0.6). Порядок:
DOC001 → UXA001–004 → TRK001–003 → UXA005–010 → UIX001–007 → M110 → M111,
STAT001 → QA001. Каждая задача: `lint` + `typecheck` + `test` + web export.

## [x] DOC001 — Зафиксировать решения в документах

- [x] spec v3.2: §0.6 «Трек», пометки в §4.2/§4.3/§5.2/§13.3/§13.7/§31/§49.2
- [x] §46–§57 и заголовок §45 развёрнуты из одной строки с литеральными `\n`
- [x] momentum-spec §10: v1.1 (охват треков за 7 дней), пример, пересчёт истории
- [x] журнал решений и PL001 обновлены

## [x] UXA001 — Онбординг и пустое «Сегодня»

- [x] пустое состояние учитывает треки; при треке без привычек и задач —
      «Добавьте первую привычку в трек» с переходом в форму привычки трека
      (`DashboardTodayDto.activeGoals`, до TRK001 в тексте — «цель»)
- [x] в онбординге видно, что направление станет первым треком
      (`TextField.hint`)
- [x] тесты `today-screen.test.tsx`

## [x] UXA002 — Архив трека

- [x] «Архивировать трек» с подтверждением на месте; активные привычки трека
      архивируются вместе с ним; история сохраняется; раздел «Архив» с
      «Вернуть» (возвращает и привычки, ушедшие в архив вместе с треком)
- [x] архивный трек не показывается в «Сегодня/Прогрессе/Треках», не входит
      в счётчик профиля и в Momentum: `momentumForDate` принимает набор
      активных id, архивные треки выпадают из числителя и знаменателя
- [x] тесты `goals-screen.test.tsx`, `momentum.test.ts`

## [x] UXA003 — Подтверждение отмены сессии

- [x] «Отменить сессию» требует подтверждения «Удалить N мин работы?»;
      кнопка `dangerGhost` отодвинута от «Сохранить результат»
- [x] тест: без подтверждения сессия остаётся RUNNING

## [x] UXA004 — Возврат на «Сегодня» после сессии

- [x] после сохранения и после удаления — `router.dismissTo('/')` вместо
      `router.back()` на пустой экран таймера; тест навигации

## [x] TRK001 — Терминология «Трек»

- [x] RU/EN строки сущности цели → трека (ключи EN тоже); «цель» в смысле
      нормы привычки («Обычная цель», «Без цели») оставлена намеренно
- [x] фейковое описание «Направление, в котором вы движетесь…» убрано:
      без описания блок «Почему это важно» не показывается
- [x] пустой блок Area убран; данные area не удаляются

## [x] TRK002 — Задача привязана к треку (миграция v5)

- [x] миграция 5 `link_tasks_to_goals`: `local_tasks.goal_id` + backfill из
      area; привычкам только с area тоже проставлен трек
- [x] `LocalTask.goalId`, фильтр `listTasks({ goalId })`, SQLite и in-memory:
      трек выводится из area, area чужого трека отклоняется, явная смена трека
      снимает скрытую area; сессия задачи и Темп берут `task.goalId`
- [x] бэкап: `database_schema_version` 5, файлы v4 проверяются как есть и
      поднимаются в памяти; `local-backup-format.md` обновлён
- [x] экран трека: плоский список задач вместо блоков area
- [x] тесты миграции на реальном SQLite, импорта v4, правил связей и
      атрибуции сессий

## [x] TRK003 — Трек в формах и навигации

- [x] выбор трека в форме задачи (чипы); из трека — возврат назад, из меню
      «+» — в «Календарь», как обещает текст формы
- [x] «Привычка» в меню «+»; «Спросить PPS» → «Указать свободное время»
- [x] «Все треки» из «Прогресса»; трек открывается с карточки «Сейчас»

## [x] UXA005 — Ответы онбординга работают

- [x] длительность/минимум профиля — дефолты форм привычки и записи работы
      (`session-defaults.ts`); ввод заменяет подсказанное значение
      (`TextField.selectTextOnFocus`), без «4530»
- [x] честное пояснение для режима планирования и стиля обратной связи
- [x] имя в приветствии, аватар по первой букве имени

## [x] UXA006 — AI скрыт без relay

- [x] `aiAssistantAvailable()` поверх `configuredRelayUrl()`: без relay скрыты
      «Спланировать с ИИ», «Описать словами», AI-правка привычки, AI-блок
      доступности; тексты профиля и меню «+» без «своими словами»
- [x] для `AiNotConfiguredError` нет «Повторить» (экраны AI по прямой ссылке)

## [x] UXA007 — Планирование без доступности

- [x] без активного окна AVAILABLE календарь (`hasAvailability`) показывает
      «Сначала укажите свободное время» со ссылкой на настройку вместо кнопок
      «Спланировать день/Собрать неделю» и предложения «0 из 0»
- [x] пустое предложение (например, всё занято) — только причина и «Закрыть»,
      без счётчика «0 из 0» и кнопок «Применить»
- [x] тесты `planning-view-screen.test.tsx`, `proposal-card.test.tsx`;
      нажатия в тестах календаря обёрнуты в `act` (иначе ломался рендер
      следующего теста файла)

## [x] UXA008 — Пропуск привычки

- [x] `deleteHabitEntry(habitId, localDate)` в порту и обоих адаптерах;
      «Отменить пропуск» на строке привычки; записанные сессии не трогаются
- [x] запись дня следует записанной работе: при завершении/ручной записи
      сессии привычки минуты (TIME) или сессии (COUNT) за локальный день
      ставят «Минимум»/«Выполнено», уровень не понижается, пропуск заменяется;
      пропуск не может затереть уже выполненный минимум (`reconcileHabitEntry`)
- [x] «Сделать минимум · N мин» на экране пропуска запускает фокус на
      минимальную цель (§6); «На сегодня дел больше нет»
- [x] тесты: «Сегодня», экран пропуска, SQLite-интеграция (часовой пояс дня,
      без понижения, отмена); 60 suites / 330 tests, lint, TS, web export

## [x] UXA009 — Частота и тип привычки

- [x] блок «Дополнительно» в создании и редактировании привычки
      (`habit-settings-fields.tsx`): тип «Минуты / Разы / Да / нет», частота
      «Каждый день / Дней в неделю / По дням недели» (+ «Дней в месяц» для уже
      месячных привычек); у «Да / нет» нет целей; ошибки раскрывают блок
- [x] частота хранится в существующем `frequencyConfig` без миграции:
      `TIMES_PER_WEEK {"times":N}` или `{"times":N,"days":[…]}`
      (`local-data/habit-frequency.ts`); смена частоты пишет ревизию
- [x] «Сегодня» учитывает частоту и COUNT/BOOLEAN: привычка на выбранные дни
      показывается только в эти дни, недельная/месячная квота — пока не
      выполнена; COUNT отмечается напрямую («2 / 2 раз»)
- [x] планировщик предлагает слоты только в выбранные дни недели
- [x] тесты: формы создания/редактирования, «Сегодня», read-model
      планирования, `habit-frequency`; 61 suites / 340 tests, lint, TS,
      web export; форма проверена в браузере на 375 px

## [x] UXA010 — Записи работы

- [x] выбор дня в ручной записи: «Сегодня», «Вчера» и ещё 5 дней чипами
      (без новой зависимости date picker); `createManualSession({ localDate })`
      ставит работу на выбранный локальный день: конец в то же время суток
      (сегодня — сейчас), начало не раньше полуночи этого дня, будущий день
      отклоняется; сегодняшняя запись после полуночи больше не уходит во вчера
- [x] корректировка длительности при завершении: «Исправить время» на экране
      завершения; `CompleteLocalSession.durationMinutes` (1–1440) в порте и
      обоих адаптерах; измеренное время остаётся в `focusedSeconds`, а день
      привычки и аналитика считают исправленные минуты
- [x] тесты: SQLite- и in-memory-адаптеры, форма записи, экран завершения;
      61 suites / 345 tests, lint, TS, web export; форма проверена на 375 px

## [x] UIX001 — Локализация и форматирование

- [x] `plural()` / `countOf()` в `lib/i18n.ts`: правила CLDR для en/ru
      записаны явно (Hermes не гарантирует `Intl.PluralRules`); «1 сессия ·
      0 задач · 0 привычек · 1 результат» в «Прогрессе», подписи счётчиков
      в «Статистике» и треках
- [x] `formatLocalDate()` в `lib/date.ts`: «13 октября», «Вторник,
      13 октября» (заглавная только первая буква); дата дня в тепловой карте,
      заголовок дня календаря без `textTransform: 'capitalize'`
- [x] цели привычки «Обычно 60 мин · минимум 20 мин» (у «да / нет» не
      показываются); «— мин» у задач без оценки скрыто; у привычек «да / нет»
      нет минут в сводке; вехи без трека без висячего « · »
- [x] EN-интерфейс: жёстко заданного русского текста вне словарей нет
      (`planning/copy.ts` — отдельные словари EN/RU)
- [x] тесты: `plural`, `formatLocalDate`, «Прогресс» на русском;
      62 suites / 350 tests, lint, TS, web export; календарь проверен в браузере

## [x] UIX002 — Тепловая карта

- [x] открывается на текущей неделе: `scrollToEnd` и при изменении недель,
      и при раскладке самой карты (ширина может устояться позже контента);
      покрыто компонентным тестом — во встроенном браузере не проверено,
      панель не отрисовывалась (нет rAF/ResizeObserver), перепроверить в QA001
- [x] подписи «пн / ср / пт» слева и месяцев сверху; при тесноте остаётся
      название месяца, который действительно начинается (`monthLabelsFor`)
- [x] легенда «Меньше ■■■■ Больше» с подписью шкалы темпа
- [x] отдельные токены `heatmapEmpty/Low/Medium/High` в обеих темах: пустые
      дни видны на фоне, низкий темп — синий, а не серый; цвета карточки
      Темпа (`momentum*`) не менялись
- [x] тесты: компонент карты, «Прогресс»; 63 suites / 352 tests, lint, TS,
      web export; подписи проверены по раскладке на 375 px

## [x] UIX003 — «Сегодня»: одна главная кнопка

- [x] одна primary-кнопка по состоянию: идущая сессия → «Продолжить»,
      задача/привычка «Сейчас» → «Начать фокус»/«Отметить», пустая система →
      «Создать трек» / «Добавить привычку»; компактный календарь на
      «Сегодня» показывает только ленту дня
- [x] вторичные действия — строками `ActionRow` в блоке «Планирование и
      записи» (`TodayPlanningActions`): «Укажите свободное время» (пока его
      нет) или «Спланировать день» с предложениями, «Добавить занятость»,
      «Настроить доступность», «Записать работу»; на «Календаре» кнопки как были
- [x] карточка идущей сессии показывает время фокуса «Идёт работа ·
      00:12:05» (паузы и перерывы не считаются, как на экране таймера)
- [x] «Ресурс · определяем ваш обычный уровень» скрыт, пока нет базы
- [x] тесты «Сегодня» (строки действий, план дня, тикающее время);
      63 suites / 353 tests, lint, TS, web export; раскладка проверена на 375 px

## [x] UIX004 — Единый каркас форм

- [x] на `SheetScreen` с футером «главная кнопка на всю ширину + Отмена»:
      новый трек, новая привычка, запись работы, пропуск привычки, пропуск
      задачи, персонализация/первый запуск («Пропустить вопросы» вместо
      «Отмена»); экран привычки — страница подробностей, не шит: у него
      `FormScrollView` без футера, назад — навигацией
- [x] прокрутка к первой ошибке: `TextField` принимает `ref`, и
      react-hook-form сам фокусирует первое неверное поле; `FormScrollView`
      (внутри `SheetScreen`) прокручивает к полю, получившему фокус вне
      видимой области (ошибка или клавиатура), видимые поля не двигает
- [x] тесты: фокус на первом неверном поле и «Отмена» в форме привычки;
      63 suites / 354 tests, lint, TS, web export; в браузере после ошибки
      фокус на поле названия, футер на 375 px

## [x] UIX005 — Онбординг

- [x] индикатор «Шаг 1 из 2» с полосками на первом запуске
- [x] «Режим планирования» и «Стиль обратной связи» — чипы с переносом
      строк и однострочным пояснением выбранного варианта; пояснения
      описывают предпочтение, а не поведение приложения (словарь значений
      в спеке не зафиксирован, экран по-прежнему говорит, что пока ничего
      не меняется)
- [x] часовой пояс: текущий (по умолчанию — устройства) с городом и
      смещением «Asia/Almaty · UTC+05:00», «Изменить» открывает поиск по
      городу на русском/английском, идентификатору и смещению
      (`Intl.supportedValuesOf` при наличии + ~60 частых поясов с русскими
      названиями, т.к. Hermes может не иметь списка; имена канонизируются)
- [x] тесты: `timezones` (канонизация, названия, летнее/зимнее смещение,
      поиск), онбординг (шаги, пояснение, выбор пояса поиском);
      64 suites / 359 tests, lint, TS, web export; проверено на 375 px

## [x] UIX006 — Типографика и мелочи

- [x] `caption`/`section` 11 → 12 px (строка 16), подписи тепловой карты
      без собственного уменьшения; тест токенов держит минимум 12 px
- [x] «Удалить локальные данные» — `dangerGhost`, «Подтвердить удаление» /
      «Заменить мои данные» — `danger`; в обоих предупреждениях кнопка
      «Сначала сохранить копию» (экспорт, не уходя из предупреждения);
      ошибка красным
- [x] пропущенная привычка: чип «Пропущено · история сохранена» и пунктирная
      метка вместо «–»
- [x] заголовок web-страницы через `expo-router/head` (SDK 57: `<Head>`):
      «Календарь · Personal Progress» по активной вкладке, по умолчанию
      «Personal Progress»; на native не рендерится. Helmet применяет
      заголовок в rAF — во встроенном браузере проверено с подменой rAF
- [x] тесты: токены, копия перед удалением, пропуск без «–»;
      64 suites / 360 tests, lint, TS, web export

## [x] UIX007 — Светлая тема и узкие экраны

- [x] проверка раскладки скриптом на web-экспорте (горизонтальная
      прокрутка, элементы за краем, обрезанный текст, наложения, контраст
      текста к фону, контент под нижней панелью после прокрутки до конца):
      15 экранов с данными — светлая тема 320/375/412 px, тёмная 320 px;
      скриншоты недоступны (панель не отрисовывается), поэтому по раскладке
- [x] контраст светлой темы: `accentPrimary`/`momentumHigh` #2E6CE6 →
      #265CC7 (подписи «Сейчас», ghost-кнопки на акцентных карточках),
      `textTertiary` #667085 → #5B6678 (подписи 12 px на утопленных и
      тонированных фонах); тест токенов проверяет 4.5:1 на всех поверхностях
- [x] кнопки строки привычки переносятся (не уходят за край 320 px);
      «Отметить выполнение» в списке — вторичная (одна primary на «Сегодня»);
      название привычки — до двух строк; трек на странице привычки
      переносится
- [x] подписи месяцев тепловой карты не обрезаются до «а…» (на web
      `numberOfLines` ограничивал ширину колонкой недели)
- [x] цели привычек в настройке фокуса и записи работы — в единицах
      привычки: «3 раз · минимум 1 раз», а не «3 мин» (`habitTargetMeta`)
- [x] итог: на всех ширинах остаётся только намеренное многоточие у
      длинного названия трека в строке привычки; 65 suites / 362 tests,
      lint, TS, web export
- [x] дополнение: число и подпись Темпа рисуются цветом диапазона, а аудит
      шёл при высоком темпе — средний диапазон светлой темы (#6F9CF5, 2.7:1)
      и низкий тёмной (#667085, 3.3:1) не читались; теперь #3A6BCB и
      #828DA0, тест токенов требует 4.5:1 для всех диапазонов

## [x] M110 — Momentum v1.1

- [x] momentum-spec §10 (утверждено владельцем 2026-10-14): GoalScore =
      0 в неактивный день, иначе 25 × min(1, goals_touched_7d / active_goals);
      `goals_touched_7d` — объединение активных треков с активностью за 7
      календарных дней, включая сегодня (`MOMENTUM_ALGORITHM.goalCoverageDays`);
      архивные треки по-прежнему вне числителя и знаменателя
- [x] версия алгоритма `1.1`; WorkScore, Consistency, Recovery, minimum day,
      тренды и streak без изменений; история пересчитывается из сырых данных
      (§10, исключение из §8)
- [x] тесты: пример §10 (56 вместо 39), неактивный день без охвата, граница
      окна 7 дней, пример §6; 65 suites / 365 tests, lint, TS, web export
- [x] Java-бэкенд (`services/backend`, необязательный после LF009) остаётся
      на v1.0: мобильное приложение его не вызывает; при возвращении сервера
      перенести §10 отдельной задачей

## [x] M111 — «Из чего сложился темп»

- [x] тап по карточке Темпа («Сегодня» и «Прогресс») раскрывает разбор:
      работа, треки за неделю, регулярность, возвращение — «12,5 / 50» с
      полоской и фактами (минуты, треки 3 из 3, дни 4 из 7, пауза);
      доли с одним знаком после запятой, чтобы сумма сходилась с итогом
- [x] подсказка следующего шага по весам momentum-spec: любое действие в
      неактивный день, шаг в незатронутом треке или ещё 30 минут работы —
      что даёт больше; «темп на максимуме», если прибавить нечего
- [x] `DailyMomentum.evidence` + `momentumBreakdown()` — данные разбора
      без изменения формулы v1.1
- [x] тесты: разбор примера §10, выбор подсказки (EN/RU);
      66 suites / 368 tests, lint, TS, web export

## [x] STAT001 — «Треки недели»

- [x] «Треки за неделю» в «Статистике»: каждый активный трек — время с
      полоской, сессии, задачи, результаты (`allocateTime` + новый счётчик
      `results`), отдельной строкой «Вне треков»; сначала самые загруженные
- [x] «Последняя работа сегодня / вчера / 9 дней назад» — по той же
      активности трека, что и Momentum; без давления (§1.4): у нового трека
      «Пока без работы», у старого — «Нет записанной работы за последние
      56 дней» (глубина загруженной истории отчёта)
- [x] «Пропущено» подписано как блоки календаря («Блоки календаря»), а
      причины пропусков — «указанные при пропуске привычек и задач за 90
      дней»: больше нет противоречия «Пропущено 0» / «Усталость 1×»
- [x] тесты: экран (порядок, давность, новый/старый трек, вне треков,
      подписи); 66 suites / 369 tests, lint, TS, web export; 320 px в браузере

## [~] QA001 — Повторный аудит

- [x] сценарии аудита на web: headless Chrome через DevTools-протокол со
      свежим профилем — RU/тёмная/375×812 (полный путь: онбординг → трек →
      привычка → запись работы → фокус → результат → пропуск → профиль →
      удаление данных → прогресс/статистика/календарь) и EN/светлая/412×915;
      21 проверка PASS, аудит раскладки 13 экранов без замечаний
- [x] 20 скриншотов `docs/qa/qa001-*.png` (RU/EN, тёмная/светлая, 375/412);
      неиспользуемый скриншот старой регистрации удалён, раздел APS009 в
      `release-verification.md` помечен историческим
- [x] отчёт и таблица статусов улучшений: `docs/qa/ux-audit-2026-10-recheck.md`
      (исходный документ аудита вне репозитория)
- [ ] Expo Go на Android — владелец (перед обновлением установленной версии
      сделать бэкап: TRK002 переводит схему v4 → v5)
- [x] найдено и исправлено (web): переход по адресу внутри приложения
      давал «Не удалось открыть локальные данные» без восстановления —
      Chrome замораживал прежнюю страницу в bfcache вместе с воркером
      expo-sqlite, а `AccessHandlePoolVFS` держит файлы OPFS всю жизнь
      воркера. Страница держит Web Lock (`holdDatabaseLock`): новая страница
      вытесняет замороженную, открытие базы повторяется до 5 раз; вторая
      живая вкладка получает «Personal Progress уже открыт в другой вкладке».
      Проверено в headless Chrome с включённым bfcache и двумя вкладками

# Отзыв владельца с телефона (приоритет 2026-10-16)

Expo Go на Android, 2026-10-16: скриншоты календаря и просьбы владельца.

## [x] CAL005 — Часы на оси дня видны целиком

- [x] ось дня оставляет поле сверху и снизу (`DAY_AXIS.inset`): первая и
      последняя метки часа (08:00, 21:00) не обрезаются, следующий блок
      «Нужно выбрать время» не прилипает к последней метке
- [x] линия «сейчас» стоит на текущей минуте (раньше была ниже на полстроки)
- [x] тесты раскладки оси (`dayAxisTop`/`dayAxisHeight`) и экрана

## [x] CAL006 — Поставить привычку или задачу на выбранное время из календаря

Владелец не нашёл, как поставить существующую привычку на время: пустая ось
ничего не предлагает, «Запланировать» внизу вело к ошибке без свободного
времени, а «Добавить занятость» создало блок «Занято» вместо привычки.
Решение владельца 2026-10-16 — в «Журнале решений».

- [x] правило ручного размещения `checkManualPlacement`: нельзя на
      фиксированную занятость и поверх других планов; вне отмеченного
      свободного времени — можно, блок подписан «Вне свободного времени»
      (только когда свободное время вообще задано). Автоматический план и AI
      по-прежнему используют `canPlace` (§46.8); «перегружен» = пересечение
- [x] нажатие на пустое место оси дня → «Что поставить на 18:00?»: активные
      привычки (новая сессия на норму, иначе минимум, не-временные — 30 мин)
      и задачи без времени (их оценка); выбор ставит на это время
      (`placeAction` → `scheduleAction`), занято — понятная ошибка, экран
      остаётся открытым; пусто — «Новая привычка» / «Новая задача»
- [x] нажатие сквозь свободные окна, занятое время не пропускает; привязка к
      четверти часа; для экранного диктора — ближайшая четверть часа сегодня
      или 09:00; на web точка клика из `offsetY` (DOM click без `locationY`)
- [x] подсказка над осью; «Добавить занятость» → «Отметить занятое время»;
      пояснения «PPS проверит, что это время не занято» и «Автоматический
      план использует только отмеченное свободное время…»
- [x] тесты: движок, модель чтения, экран выбора (EN/RU), нажатие по оси
      (native и web). Web: RU светлая и тёмная 390, EN тёмная 375, настоящий клик
      мыши на 18:07 → 18:00, привычка встала 18:00–19:00, аудит без
      замечаний — `docs/qa/cal006-web-*.png`

## [x] CAL007 — Перенос блока долгим нажатием и перетаскиванием

Просьба владельца. Куда можно ставить — правило из CAL006.

- [x] долгое нажатие (350 мс) поднимает блок дела с вибрацией, перетаскивание
      двигает его с шагом 15 минут в пределах суток; на блоке видно название
      и новое время; отпускание сохраняет (`placeAction`, длительность
      сохраняется), на занятом времени блок возвращается и над осью видна
      ошибка; короткое нажатие по-прежнему открывает перенос по времени
- [x] react-native-gesture-handler и reanimated уже были в зависимостях:
      добавлен корневой `GestureHandlerRootView`, календарь прокручивается
      `ScrollView` из gesture-handler, чтобы прокрутка не мешала переносу;
      для экранного диктора — действие «activate» открывает дело
- [x] тесты: шаг и границы переноса, тап, перенос, отказ на занятом времени
      (jest-utils gesture-handler). Web: настоящей мышью — удержание и
      перетаскивание на час вниз, блок 18:00 → 19:00–20:00 —
      `docs/qa/cal007-web-*.png`
- [x] владелец проверил на Android в Expo Go (2026-10-16): постановка
      нажатием на ось и перенос долгим нажатием работают

## [x] AIK001 — AI со своим API-ключом

Решение владельца 2026-10-16 — в «Журнале решений» и поправке ADR-010.

- [x] «Профиль → AI-помощник»: ключ (скрытое поле), адрес сервиса
      (`https://api.xiaomimimo.com/v1`), модель (`mimo-v2.6-pro`, правится);
      «Проверить и сохранить» делает один пробный запрос и сохраняет только
      при успехе; ключ больше не показывается; «Выключить и удалить ключ»
- [x] ключ — в `expo-secure-store` (на web — только на сессию); в базу и
      копии данных не попадает
- [x] `createDirectModel`: OpenAI-совместимый `chat/completions`, только
      https, ответ — JSON-объект без Markdown вокруг; отказ ключа/модели —
      понятная ошибка; relay при сборке приоритетнее
- [x] кнопки AI появляются сразу после сохранения ключа
      (`useAiAssistantAvailable`), без ключа — скрыты, как раньше
- [x] тесты: адаптер, выбор модели, экран (успех, отказ на русском,
      удаление), граница архитектуры (единственный секрет — ключ владельца)
- [ ] проверка владельцем на телефоне с настоящим ключом

## [x] AST001 — Один «Ассистент» вместо разрозненных кнопок ИИ

Владелец: ИИ был разбросан по экранам с разными кнопками («Описать
словами», «Разобрать расписание», «Спланировать с ИИ», «Изменить словами»)
и мешал ручным формам. Решение 2026-10-16 — один Ассистент (ключ — AIK001).

- [x] вход: кнопка ✦ на «Сегодня» рядом с профилем и строка «Ассистент» в
      «+»; только когда ИИ включён
- [x] экран как переписка: примеры запросов, поле, «Отправить»; ответ —
      карточка предложения прямо в переписке; «Готово» / «Отклонено»
- [x] маршрутизатор: первый запрос к модели выбирает действие (привычка,
      свободное время, план дня/недели, изменение привычки, «не понял»);
      ответ проверяется строго (`validateAssistantRoute`: только известные
      действия и существующая привычка); затем прежний проверенный сценарий
      строит несохранённое предложение, применяется только по кнопке
- [x] убраны: экраны «Новая привычка с ИИ» и «Планирование с ИИ», блок ИИ
      в доступности, «Описать словами» в форме привычки и треке,
      «Спланировать с ИИ» в календаре, «Изменить словами» на привычке
- [x] тесты: маршрутизатор; ассистент — привычка, свободное время с
      правкой окна, план с применением, изменение привычки, устаревшее
      изменение отклоняется, «не понял», неверный ответ модели ничего не
      сохраняет. Web: `docs/qa/ast001/*.png` (ответы модели подменены)
- [ ] проверка владельцем с настоящим ключом

## [~] WID001 — Виджет на главном экране (Android)

Решение владельца 2026-10-16: «Сегодня» 4×2, сборка EAS Build в облаке.

- [x] `react-native-android-widget` 0.22.1 (Expo ≥ 54, RN ≥ 0.76; новых
      транзитивных зависимостей нет, audit без изменений: 0 critical);
      config plugin в `app.json`, `android.package` `com.sikozh.personalprogress`
- [x] виджет «Сегодня»: дата, Темп, «Сделано N из M», до 4 строк — сначала
      пропущенные, потом запланированные по времени, открытые привычки
      (прогресс как на «Сегодня»), дела без времени, затем сделанное; «+N»;
      светлая и тёмная темы из палитры приложения; нажатие открывает
      приложение; до онбординга — «Откройте Personal Progress, чтобы начать»
- [x] данные из локальной базы (`loadTodayDashboard`), язык — из workspace;
      перерисовка после каждой записи (`invalidateLocalQueries`) и раз в 30 мин
- [x] библиотека подгружается только при наличии нативного модуля: в Expo
      Go, iOS, web и тестах её импорт падал бы; точка входа `index.ts`
      регистрирует обработчик синхронно
- [x] `eas.json`: профиль `preview` → APK; превью для списка виджетов
- [x] тесты: модель (порядок, EN/RU, пусто), обработчик (обе темы, чужой
      виджет, до онбординга), отсутствие модуля
- [x] сборка APK в EAS (аккаунт владельца `s1ko`, проект
      `@s1ko/personal-progress-system`, ключ подписи хранит EAS):
      `npx eas-cli build -p android --profile preview`
- [ ] проверка на телефоне: добавить виджет, отметить привычку — виджет
      обновился; темы; нажатие открывает приложение

# UX-аудит 2026-10-17 (приоритет 2026-10-17)

Основание: `docs/qa/ux-audit-2026-10-17.md` (web 412×915, реалистичные
данные, RU, светлая и тёмная тема). Порядок: UXB001–UXB005 (P1) →
UXB006–UXB009. Старт — по команде владельца.

## [x] UXB001 — Расписание недели: просмотр, правка, удаление

- [x] экран «Расписание недели» (`/schedule`, вместо `/ai-availability`):
      свободное и занятое время по дням недели, ниже — предстоящая разовая
      занятость; строка открывает правку
- [x] свободное время (`/planner/free-time`): сразу на несколько дней
      (чипы дней, «Будни», «Выходные»), правка одного окна, удаление —
      деактивация правила
- [x] занятое время (`/planner/commitment`): «Один раз» (дата) или «Каждую
      неделю» (дни), правка и удаление; повторяющуюся работу пн–пт теперь
      можно задать вручную
- [x] нажатие на блок занятости в календаре открывает его правку
- [x] удалённая запись остаётся на экране до его закрытия (иначе обновление
      данных снимало форму раньше перехода назад — найдено в браузере)
- [x] тесты: список, добавление на будни, перенос и удаление окна,
      обязательный день, недельная и разовая занятость, удаление, нажатие на
      блок в календаре; 71 suites / 403 tests, lint, TS, web export;
      сценарий пройден в браузере на 412 px

## [x] UXB002 — Время без набора текста

- [x] экран «Запланировать / Перенести / Найти время» (`loadScheduleDraft`):
      заголовок — название привычки или задачи; у переносимой задачи —
      «Сейчас стоит: Чт, 15 окт., 20:00»
- [x] длительность берётся из плана (обычная цель, «Минимум · N мин», длина
      задачи) — вводится только начало, конец считается сам; по умолчанию —
      первое свободное начало нужной длины (`fittingStarts`, не раньше
      текущего времени), остальные — чипами «Свободно в этот день»; без
      подходящего окна — пояснение, время можно ввести самому
- [x] дата — чипами «Сегодня / Завтра / вс, 18…» (7 дней; разовая занятость
      — 14); `TimeField`: цифровая клавиатура, двоеточие ставится само
      («1830» → «18:30»); в формах свободного и занятого времени и в правке
      слота предложения (там теперь меняется только начало, длина слота
      сохраняется)
- [x] из текстов ушли «PPS проверит…», «Вариант цели», «Выберите
      реалистичное время»
- [x] тесты: экран (привычка, минимум на другой день, перенос задачи, нет
      окна, конец после полуночи), `formatTimeInput`, `fittingStarts`, правка
      слота; 72 suites / 409 tests, lint, TS, web export; экран проверен в
      браузере на 412 px

## [x] UXB003 — Трек у привычки

- [x] общий `TrackChips` (треки + «Без трека») в формах новой привычки,
      задачи и в предложении привычки Ассистента; по умолчанию — трек,
      откуда открыта форма, иначе единственный активный трек, иначе «Без
      трека» — выбор виден до сохранения
- [x] смена трека в настройках привычки; скрытая legacy-area старого трека
      при этом снимается; неиспользуемый параметр `areaId` формы убран
- [x] тесты: привычка из трека, выбор трека из «+» при нескольких треках,
      перенос привычки в другой трек; 72 suites / 411 tests, lint, TS, web
      export; форма проверена в браузере

## [x] UXB004 — Правка и удаление записей работы

- [x] порт `editSession` / `deleteSession` (SQLite и in-memory): только
      завершённая работа; день переносится с тем же временем суток, не в
      будущее; 1–1440 мин
- [x] отметка привычки за день следует записанной работе в обе стороны
      (`resyncHabitEntry`): больше работы — уровень растёт как раньше;
      уровень, который дала исправленная или удалённая работа, опускается
      или снимается; ручная отметка и пропуск остаются. Темп и статистика
      считаются из сырых данных и пересчитываются сами
- [x] «История»: группы по дням с суммой, только завершённая работа, без
      «Завершено · Вручную»; запись открывает «Исправить запись»
      (`/session-edit`: день чипами, минуты, результат), удаление — после
      подтверждения «Удалить N работы? Темп и статистика пересчитаются.»
- [x] тесты: SQLite (опечатка 310 → 31 опускает «Выполнено» до «Минимума»,
      перенос дня, будущее и 0 мин отклоняются, удаление, ручная отметка
      остаётся, идущий таймер не трогается), in-memory, экран правки, история;
      73 suites / 417 tests, lint, TS, web export; проверено в браузере

## [x] UXB005 — «Спланировать день» без лишнего

- [x] привычка, уже сделанная или запланированная в периоде, не получает
      карточку с ошибкой — её просто нет в плане; привычки «да / нет»
      (`needsTimeBlocks`: только «Минуты» и «Разы») не получают блоков
      времени ни в плане, ни в «Нужно выбрать время», ни в «Что поставить
      на …» — их отмечают, а не планируют
- [x] один `PlanProposalCard` вместо карточки на каждую привычку (Календарь,
      «Сегодня», Ассистент): привычки списком со слотами-галочками,
      «Изменить» сдвигает начало, одна кнопка «Применить (N)» и «Отклонить»;
      невыбранное просто отбрасывается
- [x] перевод «The requested recurrence is already covered in this horizon»
      на случай, если строка всё же попадёт в интерфейс
- [x] тесты: план пропускает «да / нет» и уже сделанное, карточка применяет
      выбранное с правкой времени одной кнопкой, пустой план — только
      «Закрыть»; 73 suites / 418 tests, lint, TS, web export; проверено в
      браузере

## [x] UXB006 — Календарь открывается на «сейчас»

- [x] сегодняшний день открывается прокрученным к линии текущего времени
      (два часа над ней видны); один раз при открытии, а не каждую минуту
      (`CalendarScrollContext`, `measureLayout` от линии «сейчас»)
- [x] шапка — только «Календарь»: без слогана «Сделайте время видимым» и
      описания; убрана «Перепланировать день» — в режиме дня она повторяла
      «Спланировать день»
- [x] тест: время показывается один раз при нескольких раскладках;
      73 suites / 419 tests, lint, TS, web export; в браузере в 18:10 экран
      открывается на 16:00–24:00

## [x] UXB007 — Навигация без тупиков

- [x] `BackButton` «‹ Назад» на «Треках», «Профиле», «Истории» и странице
      привычки; без истории переходов ведёт на «Сегодня»
- [x] вкладки помнят путь (`backBehavior="history"`): «Назад» с «Треков»
      возвращает в «Прогресс» или «Профиль», откуда их открыли
- [x] «3 Треки ›» в профиле открывает треки; на «Прогрессе» профиль
      открывается тем же значком человека, что и на «Сегодня», а не
      шестерёнкой
- [x] тесты: счётчик треков в профиле; 73 suites / 419 tests, lint, TS, web
      export; в браузере «Прогресс → Все треки → Назад» и «Профиль → Треки →
      Назад» возвращают обратно

## [x] UXB008 — Цифры и подписи

- [x] страница привычки: «16 окт. · Минимум · 25 мин», цели и накопленное —
      «16 ч 25 мин» (`formatMinutes` в `lib/i18n` вместо пяти копий);
      кнопки «Начать фокус» и «Записать работу» (запись открывается с этой
      привычкой)
- [x] Статистика: «5 из 5 активных дней» — считаются только начавшиеся дни
      недели; «Текущая неделя · 12 окт. – 18 окт.» вместо «№ 42»; «Сделано за
      неделю: 12 сессий · 1 задача · 15 отметок» (склонения); «Планируйте
      сложную работу на понедельник»; совет о лучших часах убран — он
      повторял карточку над ним
- [x] Прогресс: «55 отметок» вместо «55 привычек»; «Средний рабочий день,
      первая → вторая половина периода» и только когда в первой половине
      была работа; треки по работе за неделю; «Карта активности» вместо
      «История вклада». Календарь: «4 ч свободно», «2 ч 30 мин свободно»,
      «Занято: 1 · В плане: 1» вместо «Гибких»
- [x] фокус: длительность — «обычная сессия» из профиля; «да / нет» не
      предлагаются для фокуса и записи минут («Что поставить» — в UXB005);
      в записи работы только открытые задачи. Предвыбор задачи «Сейчас» не
      нужен: с её карточки фокус стартует сразу
- [x] после сессии — «Сегодня: 26 / 60 мин» по привычке и подпись «Трек»
      вместо «Действие → Трек»; «Позже» на «Сегодня» без уже закончившихся
      блоков
- [x] тесты: страница привычки, запись работы с привычкой и без «да / нет»,
      длительность фокуса из профиля, статистика (дни недели, даты, совет на
      русском), прогресс; 73 suites / 421 tests, lint, TS, web export

## [x] UXB009 — Единые названия

- [x] «Расписание недели» (весь график) и «Добавить занятое время» (разовый
      блок) — одинаково на «Сегодня», в меню «+», профиле и календаре; вместо
      «Настроить доступность», «Указать свободное время», «Доступное время»,
      «Добавить событие», «Фиксированная занятость»
- [x] «трек» вместо «направления» в онбординге, профиле, треках и
      статистике; без «PPS» в текстах копии данных; в предпросмотре копии —
      «Свободное время: 7 · занятое время: 6» без скрытых «Направлений»
- [x] в меню «+» появилась «Записать работу»; неиспользуемые тексты времён
      AI-кнопок убраны из словарей
- [x] 73 suites / 421 tests, lint, TS, web export; подписи проверены в
      браузере

## Вопросы владельцу — решены 2026-10-18

Владелец ответил «да» на все шесть вопросов (см. «Журнал решений»):
UXB010–UXB015.

## [x] UXB010 — «Сегодня» короче, Темп наверху

- [x] нет блока «Позже»: занятое и свободное время — в Календаре; вся
      запланированная на сегодня работа — списком «Дальше» с «Начать фокус»
- [x] нет строк «Добавить занятое время» и «Расписание недели» (они в «+»
      и профиле); остались «Спланировать день» и «Записать работу», а без
      свободного времени — подсказка задать его
- [x] Темп — одна строка под приветствием: «Темп 64 · Устойчивый темп ·
      +12 за неделю»; нажатие раскрывает среднее, серию и разбор; падение
      за неделю показывается только в раскрытом виде
- [x] компактный режим PlanningView удалён вместе с «Позже»
- [x] тесты «Сегодня» и `MomentumLine`; проверено в браузере (412 и 320 px)

## [x] UXB011 — Восстановление без давления

- [x] при активном восстановлении «Сейчас» — первый открытый шаг
      восстановления: «Восстановление · Тренировка · 20 мин — минимум · Ваши
      прошлые достижения сохраняются», фокус планируется на минимум; задачи
      ждут в «Дальше» и «Нужно найти время»
- [x] отдельная карточка «Восстановление» с теми же привычками удалена;
      падение Темпа видно только в раскрытой строке Темпа (UXB010)
- [x] тесты: «Сегодня» после перерыва; правила восстановления —
      `recovery-read-model.test.ts`; проверено в браузере на данных аудита

## [x] UXB012 — Без настроек, которые ничего не меняют

- [x] «Режим планирования» и «Стиль обратной связи» скрыты в онбординге,
      «Персонализации» и профиле вместе с пояснением «пока не меняют работу
      приложения»; сохранённые значения остаются в профиле и копии данных
      (форма пересохраняет их без изменений)
- [x] тесты онбординга и профиля; проверено в браузере

## [x] UXB013 — Пропуск без обязательной причины

- [x] «Подтвердить пропуск» у привычки и задачи работает без причины; над
      списком — «Причина (необязательно)», повторное нажатие снимает выбор;
      быстрый пропуск «да / нет» больше не пишет фиктивное «Другое»
- [x] локальная миграция 6 `optional_habit_skip_reason`: таблица отметок
      пересоздаётся с копированием всех строк (SQLite не меняет CHECK на
      месте); остальные правила (нет значения у пропуска, нет причины без
      пропуска) сохранены
- [x] копии данных схемы 5 восстанавливаются как есть; «Что помешало плану»
      считает только указанные причины
- [x] тесты: миграция на настоящей SQLite (строки и индексы целы), пропуск
      без причины, импорт копии схемы 5; в браузере профиль аудита перешёл
      с 5 на 6 без ошибок

## [x] UXB014 — «Во сколько» в ручной записи

- [x] в «Записать работу» есть «Во сколько начали (необязательно)»: цифры,
      двоеточие ставится само; время — по часовому поясу приложения на
      выбранный день; пусто — как раньше, запись заканчивается в текущее время
- [x] запись, которая закончилась бы в будущем, не сохраняется: «Работа не
      может заканчиваться в будущем. Укажите время раньше.»; неверный формат —
      «Формат: ЧЧ:мм»
- [x] «Лучшее время для работы» в Статистике считается по началу записи —
      теперь это время работы, а не ввода
- [x] тесты: запись вчера в 07:00, неверный формат, конец в будущем;
      проверено в браузере

## [x] UXB015 — Роли «Статистики» и «Прогресса»

- [x] Статистика — текущая неделя и закономерности (без изменений);
      Прогресс — накопленное за выбранный период, треки, результаты, карта
      активности и история сессий
- [x] из Прогресса убрана карточка Темпа (он на «Сегодня», UXB010); у трека —
      «Работа за период» вместо «за неделю» и «Работа за 3 месяца» (подпись
      была неверной при 6 мес. и 1 годе); треки — по работе за период
- [x] неиспользуемые `useMomentum` и обёртка `MomentumView` удалены
- [x] тест «Прогресса»; проверено в браузере

## [x] L10N001 — Полная русская локализация mobile

- [x] Единый RU/EN словарь: основные табы, авторизация, профиль, формы,
      сессии, история, аналитика, планирование и восстановление.
- [x] Реактивное переключение языка в профиле и до входа; сохранение выбора.
- [x] Локализованы даты, единицы, статусы, причины пропуска, ошибки и
      детерминированные пояснения backend. Пользовательский текст сохраняется.
- [x] Регрессионные тесты RU/EN, lint, typecheck, export и визуальная проверка:
      `translations-coverage.test.ts` проверяет, что у каждого литерала
      `t('…')` в коде есть русская строка и что перевод сохраняет все
      подстановки `{{n}}` (так нашлась «Streak · {{0}} {{1}}» → теперь
      «Подряд: 5 дней» через `countOf`); экранные тесты на RU; визуальная
      проверка RU/тёмная и EN/светлая — скриншоты QA001.

## [x] PROD001 — Dockerfile backend

AC:

- [x] `services/backend/Dockerfile`: multi-stage (Temurin 25 JDK → JRE),
      layer-кэш зависимостей, non-root user, `EXPOSE 8080`
- [x] `services/backend/.dockerignore` (без `target/`)
- [x] образ собирается (`docker build` ок); контейнер стартует Spring Boot
      и корректно падает на отсутствии БД (проверено)
- [x] тестовый образ удалён, в репозитории только Dockerfile

Примечания:

- Dockerfile переехал из `infra/docker/` в `services/backend/` (PROD003):
  модель Root Directory в Railway требует Dockerfile внутри контекста.

Зависит от: P004.

## [x] PROD002 — CI: docker build

AC:

- [x] job `docker` в CI: сборка образа из `infra/docker/Dockerfile`
      (параллельно с backend/mobile)
- [x] все 3 job зелёные в GitHub Actions

Зависит от: PROD001.

## [-] PROD003 — Railway: backend + PostgreSQL + Redis

Отменено целевым решением ADR-010 от 2026-10-11: Railway/PostgreSQL/Redis больше
не являются product runtime. Готовые legacy-пункты сохранены ниже как история;
optional stateless AI relay потребует отдельного решения о провайдере.

AC:

- [x] Dockerfile в контексте для Railway (`services/backend/`);
      CI обновлён; сборка проверена
- [x] `infra/railway/DEPLOY.md`: пошаговый деплой (проект, Postgres+Redis,
      Root Directory, Variables, healthcheck, проверка)
- [ ] сам деплой и секреты — действие владельца (нужны Railway-аккаунт,
      подключение репозитория, `JWT_SECRET`)

## [x] PROD004 — Observability: structured logs, request IDs, health

AC:

- [x] `RequestIdFilter` (новый `shared.web`): генерация/проброс
      `X-Request-Id`, MDC, заголовок в ответе; тесты (2)
- [x] локально — читаемый pattern-лог с requestId;
      `prod`-профиль — JSON через logstash-encoder 9.0 (на Jackson 3,
      в пару к Boot 4); секреты/health-payloads не логируются
- [x] health endpoint есть (`/actuator/health`, используется Railway +
      DEPLOY.md); error tracking (Sentry) — позже, нужен аккаунт/DSN
- [x] `./mvnw test` — 310/310 зелёные

Зависит от: PROD001.

Зависит от: Phase 0–7.

---

# Personal Progress 2 (приоритет 2026-11-19)

Внедрение дизайн-системы «Personal Progress 2» и холста «Personal Progress —
компактный редизайн» (spec v3.3 §0.7, §5.4.1). Порядок: DS200 → DS201 → DS202
→ DS203 → DS204–DS206 → DS207 → STR001–STR003 → DS2QA. Компоненты дизайна
встают на место существующих (NowCard → `current-action-card`, MissedBanner →
`missed-actions-section`, MomentumCard, SectionHeader, Button, TabBar — в своих
файлах); новые — только TrackTag, TrackColorPicker, TrackBreakdown, PlanRow.
`testID` сохраняются.

## [x] DS200 — Решения в документах

- [x] spec v3.3: §0.7 (дизайн PP2, цвет трека, стрик по треку), §5.4.1
      (правила стрика)
- [x] momentum-spec §5: общая серия не показывается, формула Momentum та же
- [x] план и журнал решений

## [x] DS201 — Токены Personal Progress 2

- [x] `colors.ts`: значения из `tokens.json` PP2; новые `accentContrastMuted`,
      `meterLow/Medium/High`, `track-<key>` и `track-<key>-tint` (8 ключей),
      `streakFlame`, `streakFlame-core`, `streakFreeze`, `streakFreeze-text`,
      `streakFreeze-tint`, `streakFreeze-edge`; `backgroundSunken` и
      `heatmap*` остаются
- [x] `typography.ts`: шкала `score` 36, `metric` 28, `title` 22, `headline`
      17, `section` 15/700, `body` 15/500, `label` 14/600, `small` 13,
      `caption` 12, `micro` 11, `code`; замены `mega`→`score`,
      `hero`→`metric`, `feature`→`title`, `subtitle`→`headline`, `display`
      удалён; `section` без разрядки и верхнего регистра, цвет `textPrimary`
- [x] `spacing.ts`: `md2` 20; радиусы `xs` 3, `sm` 8, `md` 10, `lg` 12, `xl`
      удалён (места → `lg`); размеры `control-lg/md/sm` 44/40/32, `planRow`
      48, `planTimeCol` 48, `streakDay` 32, `tabbar` 64; тень `fab`
- [x] `tokens.test.ts` и экран превью дизайн-системы обновлены; контраст
      текста ≥ 4.5:1 в обеих темах проверяется тестом
- [x] lint, typecheck, тесты; скриншоты — в DS2QA (после DS202–DS206 экраны
      всё равно меняются)

## [x] DS202 — Кнопки, заголовки секций, нижняя панель

- [x] `Button`: размеры `lg` 44 / `md` 40 / `sm` 32 (hitSlop до 44), тона
      `primary`, `inverse`, `secondary`, `quiet`, `ghost`; `danger` и
      `dangerGhost` остаются
- [x] `SectionHeader`: заголовок `section` + справа счётчик (`small`
      `textTertiary`) или ссылка (`small` 600 `accentPrimary`)
- [x] `AdaptiveTabBar`: прикреплена к краю, 64 px + safe area,
      `backgroundElevated` с линией сверху; активная вкладка — плашка 52×28
      `accentSoft`; «+» 44 px с тенью `fab`
- [x] надзаголовки (`variant="section"` над `title`: «Сегодня», треки,
      Прогресс, Статистика, профиль, итог сессии, карточка Темпа) — на
      `micro`/`label` или убрать: после DS201 `section` = 15/700 и спорит с
      заголовком; длинные подписи не переносятся на 320 px
- [x] тесты компонентов; скриншоты — в DS2QA

## [x] DS203 — Цвет трека (миграция v7)

- [x] миграция v7: `local_goals.color TEXT NOT NULL` с CHECK по ключам
      палитры, существующие треки — по порядку палитры от старшего; таблица
      истории нормы `local_goal_streak_norms (goal_id, effective_week,
      weekly_norm)` — пустая, используется в STR001
- [x] `createGoal` без цвета получает первый ключ, не занятый активными
      треками (иначе `teal`) — так работают онбординг и форма трека (импорт
      идёт через восстановление); `updateGoal` меняет цвет; неизвестный ключ —
      ошибка валидации; ключи палитры — один источник `local-data/track-colors.ts`
- [x] бэкап: `database_schema_version` 7, файлы v4–v6 обновляются при
      восстановлении (цвета по палитре, норм нет);
      `docs/architecture/local-backup-format.md`
- [x] `TrackColorPicker` (radiogroup, русские названия цветов, образец тега) в
      форме создания и редактирования трека; `TrackTag` (`default`, `dot`,
      `onAccent`)
- [x] цвет трека: строки задач и привычек, блоки Календаря, «Треки за
      неделю» в Статистике, карточки треков в Прогрессе
- [x] виджет треки не читает — правки не нужны
- [x] тесты миграции v6→v7 на настоящем SQLite (CHECK цвета и нормы, каскад),
      импорта бэкапа v6, недопустимого цвета в v7, round-trip v7, выбора цвета
      по умолчанию в обоих адаптерах

## [x] DS204 — «Сегодня»: план по времени

- [x] read model: задачи и привычки со временем на сегодня одним списком по
      времени; текущий элемент (или ближайший следующий); «N из M сделано»
- [x] `PlanRow`: колонка времени 48 px, отметка (сделано / минимум /
      открыто), название, `TrackTag`; сделанное — `textSecondary`, без
      зачёркивания
- [x] `NowCard` на месте `current-action-card`: режимы «Сейчас · до ЧЧ:ММ»,
      «Через N мин», «Восстановление» (минимум); кнопка `inverse` «Начать
      фокус» / «Открыть фокус»
- [x] `MissedBanner` на месте `missed-actions-section`: одна строка
      «Пропущено вчера: …» / «Пропущено за неделю: N» и «Перенести»
- [x] тесты «Сегодня»; `testID` сохранены, кроме `today-next`, `start-task-*`,
      `current-action-rail` (секция «Дальше» стала планом)
- [x] «Сейчас» по часам устройства (тик раз в минуту, возврат в приложение),
      «Сегодня» перечитывается только на границах блоков и в полночь, пока экран открыт;
      идущая сессия стоит в плане на своём месте

## [x] DS205 — «Сегодня»: привычки без времени

- [x] секция «Без времени в плане» с `HabitTile` (2 колонки, тон трека,
      «Найти время», рельс только при записанных минутах, «Ещё N» после
      четырёх); скрыта, когда всё размещено
- [x] внизу две кнопки `secondary`: «Спланировать день», «Записать работу»
- [x] тесты
- [x] привычка, отмеченная без блока, встаёт в план строкой «сделано» во время
      записи; быстрые действия плитки — долгим нажатием и действиями диктора;
      «Спланировать день» скрыта, когда планировать нечего или нет свободного времени

## [x] DS206 — Карточка Темпа и «Сегодня по трекам»

- [x] `MomentumCard`: число `score` по полосам, название полосы, «+N за
      неделю» (рост `statusSuccess`, падение `textSecondary`), активные дни,
      шкала 10 сегментов с отметками 40 и 70; нажатие — разбор Темпа
- [x] `TrackBreakdown`: полоса минут плана по трекам с легендой; без плана
      скрыта
- [x] строка «Подряд: N дней» убрана (spec §0.7 п. 5)
- [x] тесты

## [x] DS207 — Остальные экраны по макетам

- [x] Календарь, день и неделя: шапка с компактным `SegmentedControl` (День/Неделя),
      7-дневная полоса, сводка «Свободно / Занято / В плане», блоки в цветах
      треков (название трека прижато к правому краю блока, текущий блок в
      `accentPrimary` с «сейчас», пилюля текущего времени на линии), недельный
      обзор с цветными полосами треков, «Нужно выбрать время» в общей карточке
      со счётчиком, нижние кнопки и «Расписание недели» (+ «Убрать из расписания»
      в форме переноса)
- [x] Статистика, Прогресс, «+» Быстро добавить (сгруппированный лист с пунктом
      «Трек»), форма трека (шапка «Отмена / Новый трек», `TrackColorPicker` в
      карточке, пунктирная строка «Добавить первую привычку») — по артбордам холста
      (элементы стрика оставлены для STR001–STR003)
- [x] тесты (79 suites / 531 tests, `tsc`, `eslint`), web export и скриншоты
      `docs/qa/ds207/*.png` (RU светлая и тёмная 412 px, светлая 320 px)

## [ ] STR001 — Расчёт стрика по треку

- [ ] `local_goal_streak_norms` в формате бэкапа (у таблицы составной ключ
      без `id`/`workspace_id` — слой бэкапа это пока не умеет) и проверка, что
      `effective_week` — понедельник
- [ ] детерминированный расчёт по spec §5.4.1 из истории активности треков и
      истории нормы: длина, рекорд, начало, заморозки, состояние недели и 8
      прошлых недель
- [ ] тесты: первая неделя, смена нормы посреди недели, заморозка тратится и
      копится (максимум 2), конец стрика, «Без стрика», часовой пояс

## [ ] STR002 — Норма недели и отображение стрика

- [ ] `WeeklyNormPicker` в форме трека (по умолчанию «Без стрика»)
- [ ] `StreakBadge` на карточках треков Прогресса и в «Треках за неделю»
- [ ] `StreakPanel` на странице трека
- [ ] иконки огня и заморозки (react-native-svg), без эмодзи
- [ ] тесты

## [ ] STR003 — Подсказка стрика на «Сегодня»

- [ ] `StreakHint`: одна строка под заголовком плана, только при риске
      (spec §5.4.1 п. 8), «Найти время»; при заморозке — «заморозка сохранит
      стрик»; два трека и больше — сводная строка
- [ ] тесты

## [ ] TRK004 — Блок привычки получает её трек

- [ ] при постановке привычки во время (`planning-read-model.ts` ~283 и ~627,
      ручное размещение и принятое предложение) задача получает только
      `areaId`; у привычки, привязанной к треку напрямую, блок остаётся без
      трека — нет цвета и нет минут в «Сегодня по трекам». Передавать
      `goalId` привычки или резолвить трек через `habitId` в
      `validateTaskLinks`; тест на оба адаптера

## [ ] TZ001 — Начало дня при переходе на летнее время в полночь

- [ ] `local-data/time.ts` `zonedDateTimeToUtc` / `startOfLocalDay` для зон,
      где часы переводятся вперёд в полночь (America/Santiago 2026-09-06,
      America/Havana 2026-03-08), возвращает момент на час раньше — ещё
      предыдущий день. Исправить в общем коде и тестом на эти зоны; убрать
      `shortcut:` в `features/today/use-today.ts`

## [ ] DS2QA — Проверка Personal Progress 2

- [ ] скриншоты всех экранов: 412 и 320 px, светлая и тёмная тема
- [ ] Expo Go на Android — владелец, перед обновлением сделать бэкап
      (миграция v7)

---

# Phase 10 — Huawei

H001–H005 по spec §22.4: abstraction → native module skeleton → permissions →
sleep sync → workout sync. **Не блокирует MVP.** Детализируется перед фазой.

---

# Phase 11 — Kafka

K001–K004 по spec §35. **Только при явно обоснованной event-driven задаче**
(spec §1.10, ADR-004). По умолчанию не начинать.

---

# Журнал решений

Здесь фиксируются ответы владельца продукта на открытые вопросы и отклонения
от плана.

| Дата       | Решение | Контекст |
| ---------- | ------- | -------- |
| 2026-11-19 | Дизайн mobile — Personal Progress 2: компактный масштаб, «Сегодня» как план по времени с одной карточкой «Сейчас», Темп со шкалой из 10 сегментов (заменяет «Темп одной строкой» из UXB010), цвет у каждого трека из палитры без синего. Общая серия «Подряд: N дней» заменяется стриком по треку с недельной нормой и заморозками; по умолчанию у треков «Без стрика». Формула Momentum не меняется | Решение владельца 2026-11-19, spec v3.3 §0.7, §5.4.1, DS200–DS2QA, STR001–STR003 |
| 2026-10-18 | По UX-аудиту: «Сегодня» без «Позже» и строк настройки недели, Темп — строкой наверху; при восстановлении «Сейчас» — первый шаг восстановления, без повторов и без крупного падения Темпа; «Режим планирования» и «Стиль обратной связи» скрыты, пока ни на что не влияют; причина пропуска необязательна; в ручной записи есть «Во сколько»; Статистика — неделя и закономерности, Прогресс — накопленное, треки и история, без повторов | Решение владельца 2026-10-18, UXB010–UXB015 |
| 2026-10-16 | ИИ — один «Ассистент» (кнопка ✦ на «Сегодня» и строка в «+»): пишете что угодно, он сам понимает намерение и отвечает карточкой с «Применить». Разрозненные кнопки ИИ на экранах убраны, ручные формы остаются без ИИ. Подсказка «Изучать Spring Boot» в названии привычки убрана | Решение владельца 2026-10-16, AST001 |
| 2026-10-16 | Приложение личное и не публикуется. AI — собственный API-ключ владельца (Xiaomi MiMo, OpenAI-совместимый API): вводится на телефоне в «Профиль → AI-помощник», хранится только в защищённом хранилище устройства (не в коде, git, сборке, базе и копиях), запросы идут напрямую к провайдеру. Поправка к ADR-010 («нет секрета в приложении» относилось к публикуемой сборке); relay при сборке по-прежнему приоритетнее | Решение владельца 2026-10-16, AIK001, ADR-010 |
| 2026-10-16 | Ручное размещение (своё время, нажатие на ось, перенос): нельзя на фиксированную занятость и поверх других планов; вне отмеченного свободного времени — можно, с тихой пометкой «Вне свободного времени». Свободное время ограничивает только автоматический план и AI-предложения (§46.8). Первый виджет — «Сегодня» 4×2 (Android); сборка — EAS Build в облаке (аккаунт Expo создаёт владелец). AI-ассистент — обсудить отдельно (relay, провайдер, бюджет) | Решение владельца 2026-10-16, CAL006, CAL007, WID001, AST001 |
| 2026-10-16 | Пропущенное действие — запланированное (TODO), чьё время закончилось без записанной работы: ни сессии по задаче, ни записи/сессии привычки за тот день. На «Сегодня» — блок «Пропущено» за последние 7 дней (свежие сверху, больше трёх — «Показать все»). Ярлыки: «Позже сегодня · ЧЧ:ММ» (первое свободное окно с ближайшей 5-минутной отметки), «Завтра · ЧЧ:ММ» (то же время, если свободно, иначе первое свободное окно), «Сделать минимум · N мин» (или «Начать фокус» без минимума), тихий «Пропустить» с причиной. Время считает детерминированный код, ничего не переносится само (§53.2), пропущенное не компенсируется (§7.3) | Решение владельца 2026-10-16, CAL004 |
| 2026-10-14 | Верхний уровень группировки — «Трек» (EN Track): один уровень над привычками и задачами, Area скрыта из UI и остаётся legacy-связью; внутренние имена `goals`/`goal_id` не меняются; трек можно архивировать | spec v3.2 §0.6, UX audit 2026-10, TRK001–TRK003, UXA002 |
| 2026-10-14 | Momentum v1.1: GoalScore считает охват треков за 7 дней (только в активный день); история пересчитывается целиком, т.к. snapshots нет | momentum-spec §10, M110 |
| 2026-10-14 | Запись привычки за день следует записанной работе: достигнутый минимум/норма отмечаются автоматически, пропуск их не затирает, уровень не понижается. Входы Momentum не меняются — это те же записи DONE/MINIMUM | UX audit (ожидание «Минимум выполнен»), UXA008 |
| 2026-10-14 | AI-точки входа скрываются без `EXPO_PUBLIC_AI_RELAY_URL`; реализация relay в UX-план не входит | UXA006 |
| 2026-10-14 | Ручная форма привычки получает частоту и тип учёта в блоке «Дополнительно» (§48.4) | UXA009 |
| 2026-10-11 | Local Momentum v1.0 считается детерминированно из сырых локальных данных (сессии, entries, задачи) без таблицы snapshots: история хранится целиком, удаление — только полное. Активный день для RecoveryScore — по D4 (работа, привычка или завершённая задача); тренды усредняют дни с начала истории | LF004–LF005, momentum-spec §2, §4 |
| 2026-10-11 | PPS работает без аккаунта, email, пароля и cloud sync. Device-local database — source of truth; первый запуск — вопросы персонализации; backup/transfer — явный versioned export/import. Backend мигрируется поэтапно; возможный AI relay stateless и не хранит product data | spec v3.1 §0.5, ADR-010, LF001–LF010 |
| 2026-09-17 | Пароль: минимум 8 символов без требований к составу | A003 |
| 2026-09-17 | Access 15 мин / refresh 30 дней | A004–A006 |
| 2026-09-17 | Email-верификация не нужна в MVP (личное приложение) | A003 |
| 2026-09-17 | Rate limiting: in-memory на MVP, Redis-backed в Phase 9 | A003 |
| 2026-09-20 | Принята спецификация v3.0: AI-персонализация (NL-создание привычек и доступности, proposals, подтверждение). Инвариант: AI предлагает → backend валидирует → пользователь подтверждает | spec v3.0 §0.4, §55.1 |
| 2026-09-21 | G002–G004 (Gemini): `task_type` по умолчанию `DEEP_WORK` (спек не перечисляет типы); `area_id` в tasks nullable; статусы задач с `SKIPPED`/`CANCELLED`; `DELETE /goals` архивирует, `?hard=true` — жёсткое удаление; чужой ресурс → 404 без утечки ID | G002, G003, G004 |
| 2026-09-21 | Одна активная сессия на пользователя: второй старт → 409 (защита аналитики от задвоения минут) | T002 |
| 2026-09-21 | AI-провайдер: настоящий DeepSeek API, ключ в локальном `.env` (`DEEPSEEK_API_KEY`); траты ключа без команды не производить | AI001 |
| 2026-09-21 | Momentum v1.0 утверждён: кап 240 мин, minimum day 60 мин/привычка, recovery −2 (возврат после 1 пропуска = 8, только в активный день), активный день и сброс streak | M000 |
| 2026-09-21 | Режим работы: агент идёт по бэклогу автономно, останавливается только для архитектурных/продуктовых решений (AGENTS.md §9) | — |
