# Personal Progress System — Product, UX, Architecture & AI Coding Specification

**Версия:** 3.1
**Дата:** 11 октября 2026
**Статус:** source of truth for AI-assisted development  
**Owner:** Sikich  
**Primary development workflow:** OpenCode + DeepSeek + project skills + selected MCP servers

> Этот документ является главным источником требований для реализации приложения. AI-агент не должен самостоятельно менять продуктовую концепцию, ключевые метрики или архитектурные принципы без явной команды пользователя.

## 0.4. Version 3.0 major product addition — AI-assisted personalization

Version 3.0 adds a central interaction model:

```text
USER DESCRIBES INTENT + REAL-LIFE CONSTRAINTS
                 ↓
        AI UNDERSTANDS THE TEXT
                 ↓
   STRUCTURED HABIT / TASK PROPOSAL
                 ↓
       SCHEDULE PROPOSAL
                 ↓
       USER CONFIRMS / EDITS
                 ↓
        SAVED PERSONAL PLAN
```

The application should minimize configuration burden. The user should not be required to manually fill every field of a habit or schedule before using it.

AI is an assistant for interpretation and planning, not an autonomous controller of the user's schedule. It must propose changes and wait for confirmation.

---

## 0.5. Version 3.1 architecture amendment — accountless local-first

По явному решению владельца продукта PPS является однопользовательским
**local-first приложением без аккаунта**.

Это изменение имеет приоритет над прежними требованиями об email, регистрации,
пароле, login/logout, JWT, облачной синхронизации, PostgreSQL как product source
of truth и Railway как обязательном production runtime. В частности, оно
заменяет противоречащие требования в §3, §4.1–4.1A, §16–20, §24, §31, §34,
§41, ADR-002, ADR-006, §49.2, §53.1 и §57.

Целевой пользовательский поток:

```text
FIRST LAUNCH
    ↓
OPTIONAL PERSONALIZATION QUESTIONS
    ↓
LOCAL PROFILE + PERSONAL PLAN
    ↓
DEVICE-LOCAL DATABASE
    ↓
VERSIONED EXPORT / IMPORT BACKUP
```

Обязательные правила:

1. Пользователь не создаёт аккаунт и не вводит email или пароль.
2. Данные планирования, трекинга, прогресса, аналитики и настроек хранятся на
   устройстве и доступны без сети.
3. Device-local database является product source of truth. Сетевой backend и
   удалённая БД не требуются для обычного использования приложения.
4. Cloud sync и multi-device sync отсутствуют. Перенос и восстановление данных
   выполняются через явный versioned export/import.
5. Onboarding задаёт короткие, пропускаемые вопросы для первоначальной
   персонализации; ответы остаются редактируемыми. Персонализация не должна
   изображать знания, которых у продукта ещё нет.
6. Внутренний стабильный `workspace_id` допустим только как технический ключ для
   связей и backup. Он не является пользовательской identity или аккаунтом.
7. Импорт сначала валидируется и показывает последствия, затем требует явного
   подтверждения. Ошибка импорта не должна повреждать текущие локальные данные.
8. AI остаётся опциональной сетевой возможностью. Provider key не встраивается
   в клиент. Допустим заменяемый stateless relay, который получает только
   минимальный явно подтверждённый контекст и не хранит пользовательские данные.
9. Инвариант сохраняется: **AI предлагает → локальный детерминированный код
   валидирует → пользователь подтверждает → локальные данные изменяются**.
10. Переход выполняется по repository ports/adapters, без Big Bang удаления
    рабочего backend. Старый Spring/PostgreSQL/auth контур считается
    transitional legacy до замены соответствующих mobile repositories.

Целевое локальное хранилище native mobile — SQLite с версионируемыми миграциями.
Web остаётся средой разработки/визуальной QA; его persistence adapter не должен
определять архитектуру native приложения.

Подробное решение и этапы миграции: `docs/architecture/adr-010-local-first-no-accounts.md`.

---

# 0. Product statement

## 0.1. Что это за приложение

Personal Progress System — персональная mobile-first система отслеживания долгосрочного прогресса.

Это **не обычный habit tracker**, не todo-list и не health tracker.

Главная задача продукта:

> Показать пользователю, как маленькие регулярные действия превращаются в измеримый долгосрочный прогресс, и помочь ему понять собственные закономерности продуктивности.

Основная цепочка продукта:

```text
GOAL
  ↓
AREA / SKILL
  ↓
TASK
  ↓
ACTION / WORK SESSION
  ↓
RESULT
  ↓
MOMENTUM
  ↓
ANALYSIS
  ↓
PERSONAL PATTERN
  ↓
BETTER PLAN
```

## 0.2. Главный пользовательский эффект

Через несколько месяцев пользователь должен открыть приложение и увидеть не только процент выполнения, а доказательство пути:

```text
6 months

Java                    120h+
Project                 180 sessions
Algorithms              93 tasks
English                 74h
Diploma                 56h
Training                72 sessions

Momentum trend          ↑
```

Ключевое ощущение:

> «Я действительно прошёл большой путь маленькими структурированными шагами.»

---

# 1. Product principles / invariants

Эти правила являются **не обсуждаемыми инвариантами продукта**.

## 1.1. Progress > Streak

Streak — вторичная механика.

Главное — накопленный progress и текущий Momentum.

Один плохой день не обнуляет предыдущие усилия.

## 1.2. Momentum != Streak

```text
Streak = непрерывность определённого правила.
Momentum = текущий темп движения.
Historical progress = всё уже сделанное.
```

Эти сущности никогда не должны сливаться в одну метрику.

## 1.3. Не наказывать пользователя за пропуск

После пропуска:

```text
Streak может уменьшиться / обнулиться.
Historical progress не меняется.
Momentum может снизиться, но постепенно восстанавливается.
```

## 1.4. Recovery вместо guilt

Приложение не должно использовать стыд, оскорбления, агрессивные формулировки или искусственное давление.

Оно должно показывать последствия и следующий небольшой шаг.

## 1.5. Минимум ручного ввода

Обычная фиксация действия должна занимать несколько секунд.

## 1.6. Result важнее checkbox

Предпочтительно хранить:

```text
90 min Java
→ Kafka consumer implemented
```

вместо:

```text
Java ✅
```

При этом заполнение result_note должно оставаться опциональным.

## 1.7. Не превращать продукт в RPG

Не создавать без явной необходимости:

- XP;
- виртуальную валюту;
- персонажа;
- магазин наград;
- десятки бессмысленных badges;
- leaderboard.

Главная мотивация — видимый прогресс.

## 1.8. Корреляция != причинность

Analytics может показывать наблюдаемые связи.

Она не должна утверждать, что X **вызвал** Y, если система не проводит соответствующий causal analysis.

Использовать формулировки:

> «В твоих данных наблюдается связь…»

а не:

> «X вызывает Y.»

## 1.9. Health data != medical advice

Huawei/health data используется для productivity correlations и personal planning.

Не делать медицинских диагнозов, медицинских оценок или утверждений о состоянии здоровья.

## 1.10. Не добавлять технологии ради технологий

Kafka, Redis, ML и микросервисы не должны использоваться просто ради галочек в portfolio.

Каждая инфраструктурная технология должна иметь конкретную задачу.

---

# 2. Target user / initial use case

Первая версия ориентирована на одного пользователя — студента/начинающего backend-разработчика с несколькими параллельными долгосрочными целями.

Первичные направления:

```text
Java Backend Career
E-commerce Project
Diploma
Algorithms
English
Interview / Speaking
Training
```

Но data model должен быть универсальным и позволять добавлять любые Goal/Area.

---

# 3. Core product modules

```text
Local Workspace / Onboarding
Planning
Tracking
Progress
Analytics
Health Integration
Notifications
Settings
```

Целевая product-модульность:

```text
local-data/
onboarding/
planning/
tracking/
progress/
analytics/
integrations/
notifications/
shared/
```

Существующий `identity/` backend-модуль сохраняется только как transitional
legacy во время поэтапной миграции и не является частью целевого runtime.

---

# 4. Domain model

## 4.1. Local Workspace

```text
id UUID
timezone
locale
onboarding_completed_at nullable
created_at
updated_at
```

`id` — локальный технический ключ, а не remote identity. Email, password hash и
authentication credentials в product model отсутствуют.

## 4.1A. Local Profile and Personal Preferences

The product has one editable local profile. It personalizes planning and UX
without creating an account or requiring network access.

```text
Local Workspace
├── editable local profile
├── goals
├── habits
├── availability profile
├── planning preferences
├── feedback preferences
└── integrations
```

Recommended profile fields:

```text
profile_display_name
locale
timezone
planning_mode
preferred_feedback_style
default_session_lengths
default_minimum_effort
created_at
updated_at
```

Example planning preferences:

```text
preferred_work_period = AFTERNOON
long_session_preference = 50-90m
late_evening_avoid = true
minimum_day_enabled = true
```

Do not require the user to fill every field manually during onboarding. Questions
must be short, optional and skippable. The application may infer optional
preferences from behavior later and ask for confirmation before changing
persistent preferences.

## 4.2. Goal

Большая жизненная/карьерная цель.

```text
id
user_id
title
description
status
priority
start_date
target_date
created_at
updated_at
```

Пример:

```text
Get Junior Java Backend position
```

## 4.3. Area / Skill

Направление внутри Goal.

```text
id
goal_id
title
description
weight
status
created_at
updated_at
```

Примеры:

```text
Spring
Kafka
Algorithms
English Listening
Interview Speaking
```

## 4.4. Task

Конкретная работа.

```text
id
user_id
area_id
title
description
task_type
estimated_minutes
minimum_minutes
scheduled_start
scheduled_end
status
priority
created_at
completed_at
```

## 4.5. Work Session

Фактически выполненная работа.

Это одна из главных сущностей analytics.

```text
id
user_id
task_id
habit_id
started_at
ended_at
duration_minutes
tracking_method
result_note
completion_status
created_at
```

`habit_id` — nullable ссылка на привычку пользователя (T006): сессия
может относиться к задаче, к привычке, к обоим или ни к чему (ручной
свободный лог). Чужой `habit_id` отклоняется без утечки существования.

`tracking_method`:

```text
TIMER
MANUAL
IMPORTED
```

## 4.6. Habit

Habit is a repeatable behavior specification. The user should be able to create and edit it with either a minimal form or natural language.

```text
id
user_id
area_id
title
description
measurement_type
frequency_type
frequency_config
normal_target
minimum_target
target_unit
preferred_time_windows
avoid_time_windows
priority
active
created_at
updated_at
```

`measurement_type`:

```text
TIME
COUNT
BOOLEAN
OPTIONAL_RESULT
```

Examples:

```text
Study Java
measurement_type = TIME
normal_target = 60
minimum_target = 20
target_unit = MINUTES
```

```text
LeetCode
measurement_type = COUNT
normal_target = 2
minimum_target = 1
target_unit = TASKS
```

```text
Take creatine
measurement_type = BOOLEAN
```

### Habit editing requirements

The user must be able to edit a habit at any time. Editing future behavior must not rewrite historical Habit Entries or Work Sessions. Historical records preserve the values that were true when the activity occurred.

A habit can be edited through either:

```text
Quick edit UI
OR
Natural-language edit
```

Examples:

```text
"Make Java 90 minutes instead of 60."
"Only schedule English on Monday, Wednesday and Friday."
"I don't want reminders for this one."
"Move my algorithms habit to daytime."
```

The system converts the request into a proposed change and shows it before saving.

## 4.7. Habit Entry

Факт выполнения Habit в конкретный день.

```text
id
habit_id
user_id
local_date
status
value
note
skip_reason
created_at
```

## 4.8. Schedule Window

Доступное окно времени.

```text
id
user_id
day_of_week
start_time
end_time
window_type
priority
created_at
updated_at
```

Типы:

```text
DEEP_WORK
LIGHT_WORK
TRAINING
FLEXIBLE
REST
```

## 4.9. Daily State

Опциональные субъективные данные.

```text
id
user_id
local_date
energy_score
mood_score
stress_score
manual_note
created_at
```

Не заставлять пользователя заполнять это ежедневно.

## 4.10. Sleep Record

Нормализованный imported health data.

```text
id
user_id
source
external_id
sleep_start
sleep_end
total_minutes
awake_minutes
light_minutes
deep_minutes
rem_minutes
sleep_score
raw_payload_hash
created_at
updated_at
```

## 4.11. Workout Record

```text
id
user_id
source
external_id
started_at
ended_at
type
duration_minutes
calories
avg_heart_rate
max_heart_rate
raw_payload_hash
created_at
updated_at
```

Для первой health-версии calories/heart rate могут быть optional или отсутствовать.

## 4.12. Momentum Snapshot

```text
id
user_id
local_date
score
work_minutes
completed_tasks
completed_habits
goal_coverage
minimum_day_maintained
trend_7d
trend_14d
trend_30d
created_at
```

Snapshot производный: source of truth остаются исходные события.

## 4.13. Skip Reason

```text
NO_TIME
TIRED
TOO_HARD
DID_NOT_KNOW_WHAT_TO_DO
FORGOT
LOW_MOTIVATION
OTHER
```

## 4.14. Domain Event

Для будущего event-driven слоя.

Примеры:

```text
WorkSessionCompleted
TaskCompleted
HabitCompleted
SleepSynced
WorkoutSynced
GoalProgressChanged
```

В MVP event bus может быть application-level abstraction без Kafka.

---

# 5. Product metrics

## 5.1. Cumulative Progress

Показывает накопленное усилие:

```text
Total work time
Completed tasks
Completed sessions
Results recorded
Goal progress
```

Это самая стабильная история пользователя.

## 5.2. Momentum

Momentum — текущий темп.

Не характеризует личность и не является медицинской метрикой.

### Initial MVP model

```text
WorkScore        0..50
GoalScore        0..25
ConsistencyScore 0..15
RecoveryScore    0..10

Daily Momentum = 0..100
```

Веса должны находиться в конфигурации backend, а не быть hardcoded в mobile app.

### Требование

Версия алгоритма должна храниться:

```text
momentum_algorithm_version
```

Это позволит менять формулу и понимать, какая версия использовалась для старых snapshots.

## 5.3. Momentum trend

Использовать:

```text
7-day rolling average
14-day rolling average
30-day rolling average
```

Отдельный плохой день не должен автоматически означать проблему.

## 5.4. Streak

Streak хранится отдельно.

Пример:

```text
Streak      0 days
Momentum    73
30-day work 28h42m
```

---

# 6. Minimum Viable Day

Для направлений поддерживаются:

```text
NORMAL
MINIMUM
```

Пример:

```text
Java        90m / 20m
English     30m / 10m
Algorithms  2 tasks / 1 task
Diploma     60m / 15m
```

Минимальная версия нужна для сохранения темпа, когда нормальный план нереалистичен.

Приложение не должно представлять MINIMUM как полноценный эквивалент NORMAL. Это разные уровни достижения.

---

# 7. Recovery Mode

## 7.1. Цель

Не «наказать за провал», а восстановить рабочий ритм.

## 7.2. Activation signals

Пример rule-based MVP:

```text
Momentum below threshold N days
OR activity materially below personal baseline
OR multiple skipped mandatory tasks
```

Пороговые значения должны быть конфигурируемыми.

## 7.3. Recovery UI

```text
RECOVERY MODE

Let's rebuild the pace.

20m Java
15m Diploma
10m English

45m total

[ Start recovery ]
```

Не пытаться автоматически компенсировать всю пропущенную работу.

---

# 8. X → Y Personal Patterns

## 8.1. Concept

Система анализирует связь между условиями X и результатом Y.

### X examples

```text
sleep duration
weekday
hour of day
training previous day
previous workload
number of free windows
university day flag
energy score
stress score
skip reason history
```

### Y examples

```text
work minutes
task completion rate
deep-work sessions
Momentum
goal progress
```

## 8.2. Examples

```text
Sleep 7–8h
→ median work time 142m
```

```text
Tuesday
→ average deep work 2h12m
```

```text
After a high-workload day
→ lower probability of completing long sessions
```

## 8.3. Statistical safety rules

MVP:

```text
minimum observations: >= 10
strong pattern: >= 20
```

Suppress very small samples.

Do not surface a pattern just because a correlation exists mathematically; it must also pass product thresholds for sample size and practical effect size.

## 8.4. Wording

Correct:

> «За последние 8 недель в твоих данных дни со сном 7–8 часов сопровождались более высоким средним объёмом глубокой работы.»

Incorrect:

> «Сон 7–8 часов вызывает рост продуктивности.»

---

# 9. Energy Intelligence

Goal: connect sleep / training / self-reported state to actual behavior.

## 9.1. Do not duplicate Huawei Health

Huawei Health remains the source for detailed health visualization.

Our app displays only data needed for productivity planning and personal patterns.

## 9.2. Morning capacity

Example:

```text
SLEEP
7h41m

CAPACITY
HIGH

Suggested:
Deep work 120m
Light work 45m
```

This is a personal productivity recommendation, not a health diagnosis.

## 9.3. Important product rule

Recommendations should be based on the user's own historical data where enough data exists.

Before enough data exists:

```text
Use neutral rule-based recommendations.
```

Do not fake personalization before the system has data.

---

# 10. Weekly Report

Weekly report is a core feature.

## 10.1. Overview

```text
WEEK 37

Total focused work 11h24m
vs previous week +18%

Momentum 78
Trend +9
```

## 10.2. Where time went

```text
Java        5h10m
Diploma     2h40m
English     1h35m
Algorithms  1h09m
```

## 10.3. Best day

```text
Tuesday
4h12m
```

## 10.4. Best time

```text
13:10–16:00
```

## 10.5. Real results

Use result notes where available.

```text
Kafka consumer implemented
12 LeetCode tasks solved
Diploma section completed
```

## 10.6. Patterns

Show only high-quality patterns.

## 10.7. Recommendation

Maximum 1–3 actionable changes.

---

# 11. Long-term Progress

Views:

```text
3 months
6 months
12 months
all time
```

Example:

```text
Java           41h20m
Project        32 sessions
Algorithms     47 tasks
English        16h
Diploma        19h
Training       11 sessions
```

Also compare personal baseline:

```text
Average productive day
2h14m → 2h51m
```

---

# 12. Contribution graph

GitHub-like heatmap.

Intensity can represent Momentum or work effort. The selected metric must be clearly labelled.

Example:

```text
       Mon Tue Wed Thu Fri Sat Sun
Week1   ░   ■   ■   ░   ■   ■   ░
Week2   ■   ■   ▆   ■   ░   ■   ■
Week3   ▆   ▆   ■   ■   ■   ▆   ■
```

Tap day:

```text
September 15

Momentum 82
Focused work 3h18m
Tasks 5
Sleep 7h41m
Workout No
```

---

# 13. UX / UI Direction

## 13.1. General philosophy

UI must communicate:

> progress, direction, clarity, calmness.

Avoid generic AI-generated productivity aesthetics.

Avoid:

- random purple/blue gradients;
- excessive giant rounded cards;
- dashboard with 12 cards;
- unnecessary gamification;
- visually noisy charts;
- duplicated information.

## 13.2. Design principle

**Every screen answers one primary question.**

```text
Today      → What should I do now?
Progress   → How far have I come?
Analytics  → Why do I perform like this?
History    → What have I actually done?
Goals      → What am I moving toward?
Settings   → How does the system work?
```

## 13.3. Main navigation

Target: 4–5 tabs maximum.

Recommended:

```text
Today
Progress
Analytics
Goals
Profile
```

## 13.4. Today screen

Primary object: Momentum.

Example hierarchy:

```text
Good evening

MOMENTUM
78
↑ +9 this week

TODAY

Java Project
Kafka consumer
90 / 120m

Diploma
Section 2.1

English
18 / 30m

CAPACITY
HIGH

[ Start session ]
```

The screen should not attempt to show the whole database.

## 13.5. Progress screen

Focus on:

```text
Momentum heatmap
Cumulative effort
Goal progress
Long-term trend
```

## 13.6. Analytics screen

Focus on:

```text
Best days
Best working hours
Sleep ↔ productivity
Training ↔ next-day work
Common skip reasons
Detected patterns
```

## 13.7. Goals screen

Hierarchy:

```text
Goal
 ├── Area
 │    ├── Task
 │    └── Task
 └── Area
```

## 13.8. Recovery screen

Different visual state from normal mode.

```text
Momentum falling
        ↓
Recovery Mode
        ↓
small actions
        ↓
Momentum restored
```

## 13.9. UI architecture

React Native components should be structured around reusable primitives and features.

Recommended:

```text
app/
components/
features/
  today/
  progress/
  analytics/
  goals/
  tracking/
lib/
api/
hooks/
store/
theme/
assets/
```

---

# 14. Design system

Before building screens, create:

```text
Color tokens
Typography scale
Spacing scale
Radius tokens
Shadow/elevation rules
Icon rules
Button variants
Input states
Card rules
Chart rules
Empty states
Loading states
Error states
```

Design tokens should have stable semantic names:

```text
background.primary
background.secondary
text.primary
text.secondary
accent.primary
status.success
status.warning
status.error
momentum.low
momentum.medium
momentum.high
```

Do not scatter raw color hex values across components.

---

# 15. Figma workflow

Figma is the design source of truth for major screens and reusable components.

Recommended workflow:

```text
Product requirement
      ↓
Figma design
      ↓
Design system
      ↓
Figma MCP
      ↓
React Native implementation
      ↓
Expo MCP visual verification
```

Use Figma MCP for design context and code/component mapping where useful. Official Figma documentation supports extracting design context, generating code from selected frames, creating/updating native Figma content and Code Connect mappings. citeturn269525search0turn269525search14

Important: Figma MCP availability depends on the supported client list. Verify OpenCode compatibility at implementation time; if direct Figma MCP support is unavailable, keep Figma as the manual design source of truth rather than forcing an unsupported integration. citeturn269525search1

---

# 16. Recommended technology stack

## 16.1. Mobile

```text
React Native
Expo
TypeScript
Expo Router
TanStack Query
Zustand
React Hook Form
Zod
Expo SecureStore
SVG / Skia when needed
```

### Expo SDK version rule

Use the latest stable Expo SDK supported by the project at bootstrap time unless a specific SDK version is intentionally pinned.

The original target was Expo SDK 55; do not blindly install an old SDK if a newer stable version is required for current dependencies.

## 16.2. Backend

```text
Java 25 LTS
Spring Boot 4.1.x target
Spring Security
Spring Data JPA
Hibernate
Flyway
Maven
REST / JSON
OpenAPI
Bean Validation
```

## 16.3. Database

```text
PostgreSQL
```

Use relational modelling for core domain data.

Use JSONB only where it solves a real integration problem, e.g. selected normalized/raw metadata from external systems.

## 16.4. Cache

```text
Redis
```

Use for:

- cache;
- rate limiting;
- temporary state;
- idempotency support.

Never make Redis the source of truth for important progress data.

## 16.5. Messaging

```text
Kafka — later phase
```

Do not add Kafka to MVP merely because the portfolio stack lists Kafka.

## 16.6. Native health integration

```text
Kotlin
Expo Modules API
Huawei Health Kit / Health Service Kit APIs
```

Expo provides development builds for custom native code and Expo Modules API for Swift/Kotlin native modules. Expo documentation also recommends development builds for production-grade apps that need native code. citeturn269525search3turn269525search8turn269525search10

---

# 17. Backend architecture

## 17.1. Architecture choice

**Modular monolith.**

Do not start with microservices.

Why:

- one product/domain;
- low initial traffic;
- easier development;
- easier testing;
- lower deployment complexity;
- excellent fit for a Java portfolio project.

## 17.2. Suggested package structure

```text
com.sikich.pps
├── identity
│   ├── auth
│   └── user
├── planning
│   ├── goal
│   ├── area
│   ├── task
│   └── schedule
├── tracking
│   ├── worksession
│   ├── habit
│   ├── dailystate
│   └── skipreason
├── progress
│   ├── momentum
│   └── streak
├── analytics
│   ├── weeklyreport
│   ├── pattern
│   └── baseline
├── integrations
│   └── health
├── notifications
└── shared
    ├── error
    ├── security
    ├── time
    └── events
```

## 17.3. Layering

```text
Controller
    ↓
Application Service
    ↓
Domain / business logic
    ↓
Repository
    ↓
PostgreSQL
```

Do not put business rules in controllers.

---

# 18. Security

The accountless app has no login boundary. Protect local data through platform
application sandboxing, validated database access, safe import/export handling
and explicit destructive confirmations.

Use in the target mobile runtime:

```text
parameterized SQLite queries
schema and backup validation
transactional migrations/import
minimum necessary OS permissions
no embedded provider or backend secrets
explicit local data export/delete controls
```

If a stateless AI relay is used, it must have its own transport security, abuse
protection and secret storage. It must not become a user account service or a
product data store.

Existing Spring Security/JWT/ownership checks remain required only while legacy
backend endpoints are still reachable during migration. Health data requires
particularly careful consent, minimization and local access control.

---

# 19. API principles

The target application does not require CRUD/auth APIs for ordinary product
use. Local repositories expose typed domain operations over the device database.
The endpoints below document the transitional backend and are not target-runtime
requirements.

Base path:

```text
/api/v1
```

Examples:

```text
LEGACY POST /auth/register
LEGACY POST /auth/login
LEGACY POST /auth/refresh

GET    /goals
POST   /goals
GET    /goals/{id}
PATCH  /goals/{id}
DELETE /goals/{id}

GET    /tasks
POST   /tasks
PATCH  /tasks/{id}

POST   /work-sessions
POST   /work-sessions/{id}/complete

GET    /dashboard/today
GET    /progress/momentum
GET    /progress/history
GET    /analytics/weekly
GET    /analytics/patterns

POST   /integrations/health/sleep/sync
POST   /integrations/health/workouts/sync
```

Responses use DTOs, not JPA entities.

---

# 20. PostgreSQL and Flyway

All schema changes go through Flyway.

Example:

```text
V1__create_users.sql
V2__create_goals.sql
V3__create_areas.sql
V4__create_tasks.sql
V5__create_work_sessions.sql
V6__create_habits.sql
V7__create_momentum.sql
V8__create_health_records.sql
V9__create_domain_events.sql
```

Never manually mutate production schema.

Indexes should be introduced based on query patterns.

Important candidates:

```text
(user_id, local_date)
(user_id, started_at)
(user_id, area_id)
(user_id, status)
```

---

# 21. Analytics architecture

## Phase 1

PostgreSQL + service-layer calculations.

Use:

- averages;
- medians where useful;
- rolling averages;
- weekday buckets;
- hour buckets;
- grouped comparisons;
- simple correlations.

## Phase 2

Background jobs using Spring scheduling:

```text
Daily baseline calculation
Weekly report generation
Pattern detection
Momentum snapshots
```

## Phase 3

Kafka event stream.

Example:

```text
API
 ↓
Domain Event
 ↓
Kafka
 ├── Momentum Processor
 ├── Analytics Processor
 └── Notification Processor
```

## ML

Do not use ML initially.

First accumulate reliable user data. Determine later whether statistical rules are sufficient.

---

# 22. Huawei Health integration

## 22.1. Product role

Huawei Health integration exists to provide context around productivity:

```text
Sleep
Training
        ↓
Daily context
        ↓
Work / Momentum
        ↓
Personal patterns
```

## 22.2. Native architecture

```text
React Native / Expo
        ↓
Local Expo Native Module
        ↓
Kotlin
        ↓
Huawei Health APIs
        ↓
Huawei Health / wearable
```

The native module should return normalized DTOs to JavaScript.

Example:

```ts
SleepRecord {
  start: string;
  end: string;
  totalMinutes: number;
  lightMinutes?: number;
  deepMinutes?: number;
  remMinutes?: number;
  score?: number;
}
```

## 22.3. Sync strategy

```text
Mobile reads external health data
        ↓
Normalize
        ↓
Deduplicate using external_id / hash
        ↓
POST to backend
        ↓
Persist normalized records
        ↓
Analytics
```

## 22.4. Development strategy

### Phase 1

Manual sleep/workout input.

### Phase 2

Huawei connection + permissions + latest sleep sync.

### Phase 3

Historical sync + workouts + analytics correlations.

Do not allow Huawei SDK work to block the rest of the MVP.

Expo's documentation confirms that custom native libraries/code should use development builds rather than Expo Go, and Expo Modules API supports Kotlin native modules. citeturn269525search3turn269525search8turn269525search10

Huawei's official Health/Health Kit documentation should be consulted for the exact scopes, permissions, supported APIs and device availability at implementation time.

---

# 23. Notifications

Notification types:

```text
PLANNING
REMINDER
RECOVERY
WEEKLY_REPORT
INSIGHT
```

Do not spam.

Example:

```text
Your free window starts in 20 minutes.
```

```text
Today your minimum plan is 45 minutes.
```

```text
Your Momentum has been below baseline for 4 days.
```

Notification limits must be configurable.

---

# 24. Deployment

## 24.1. Product runtime

```text
Expo native application
└── device-local SQLite database
```

Normal product use, including planning, tracking, progress and analytics, must
work without Docker, backend availability or network access.

Docker Compose remains a transitional backend development environment until the
local repository migration is complete. Kafka and Redis must not be added to
the target runtime without a new concrete requirement.

## 24.2. Repository

```text
GitHub
GitHub Actions
```

## 24.3. CI

Minimum pipeline:

```text
git push
   ↓
GitHub Actions
   ↓
compile
   ↓
tests
   ↓
lint/static checks
   ↓
Docker build
```

## 24.4. Production

The native app package and its local database are the production product
runtime. Railway is not required for data persistence, authentication or core
features.

```text
App Store / internal distribution
└── accountless Expo native application
```

An optional network deployment may contain only capabilities that inherently
need a server, such as an AI provider relay:

```text
stateless AI relay
├── provider secret storage
├── request validation / rate limits
└── no product database and no retained personal context
```

Provider/platform selection for such a relay is a separate future decision.

## 24.5. Environment configuration

Never hardcode secrets.

Use environment variables / secret storage:

```text
DATABASE_URL
JWT_SECRET
REDIS_URL
HUAWEI_*_CONFIG
APP_BASE_URL
```

The first three values above are legacy-backend configuration during migration,
not requirements of the target accountless app. AI provider keys must never be
included in the mobile bundle.

---

# 25. AI coding workflow

## 25.1. Main tool

Use **OpenCode** as the coding agent.

DeepSeek is the default low-cost coding model.

DeepSeek officially documents OpenCode integration and current OpenCode setup. citeturn269525search13

Current DeepSeek pricing should be checked at implementation time because prices can change; the official pricing documentation should be treated as the source of truth. citeturn269525search6

## 25.2. Model strategy

Default model:

```text
DeepSeek Flash
```

Use a stronger model only for tasks such as:

```text
architecture changes
complex concurrency bugs
security review
complex analytics
native Huawei integration
large refactoring
production incident investigation
```

Do not waste expensive model usage on CRUD boilerplate.

## 25.3. One task at a time

Never prompt the agent:

> Build the entire application.

Instead:

```text
Task 001
Initialize repository

Task 002
Configure backend

Task 003
Create users table

Task 004
Implement auth

...
```

## 25.4. Standard task loop

Every task:

```text
READ
 ↓
PLAN
 ↓
IMPLEMENT
 ↓
TEST
 ↓
REVIEW
 ↓
COMMIT
```

The agent should inspect existing code before editing it.

## 25.5. Completion rule

A task is not complete if:

```text
build fails
OR tests fail
OR obvious lint/static errors remain
OR acceptance criteria are not met
```

## 25.6. Commit policy

Prefer small semantic commits:

```text
feat(auth): add refresh token flow
feat(tracking): add work session timer
feat(progress): calculate daily momentum
fix(analytics): suppress low sample patterns
```

---

# 26. Project Skills for OpenCode

Project-local skills:

```text
.opencode/
└── skills/
    ├── product-rules/
    ├── project-architecture/
    ├── backend-spring/
    ├── frontend-react-native/
    ├── ui-design/
    ├── database/
    ├── analytics/
    ├── testing/
    ├── security-review/
    └── code-review/
```

OpenCode supports project skills under the `.opencode/skills/<name>/SKILL.md` convention. Skills should provide task-specific instructions and should be loaded only when relevant. citeturn269525search15turn269525search5

## 26.1. product-rules

Must contain:

```text
Momentum != streak
Historical progress is never deleted because of a missed day
Recovery replaces guilt
Correlation != causation
No invented personalization
Health is not medical advice
Do not add gamification without product justification
```

## 26.2. project-architecture

Rules:

```text
Do not introduce microservices without justification.
Do not introduce Kafka without an event-driven use case.
Do not move business logic into controllers.
Do not duplicate domain rules.
Inspect existing architecture before changes.
```

## 26.3. backend-spring

Rules:

```text
Java 25
Spring Boot
Spring Security
Spring Data JPA
Flyway
DTO boundaries
Bean Validation
transaction boundaries
centralized error handling
ownership checks
```

## 26.4. frontend-react-native

Rules:

```text
TypeScript
Expo
Expo Router
TanStack Query
Zustand
reusable components
feature-based organization
```

## 26.5. ui-design

Rules:

```text
Use design tokens.
One primary question per screen.
No unnecessary gradients.
No generic AI productivity UI.
Reuse components.
Support loading/error/empty/success states.
Implement accessibility basics.
```

## 26.6. database

Rules:

```text
PostgreSQL
Flyway for migrations
indexes based on actual queries
UTC timestamps at persistence level where appropriate
preserve user's timezone for daily boundaries
```

Important: daily calculations use the user's configured timezone rather than assuming server local time.

## 26.7. analytics

Rules:

```text
No ML in MVP.
Suppress low sample correlations.
Distinguish correlation from causation.
Never fake confidence.
Store metric versions where appropriate.
```

## 26.8. testing

Rules:

```text
Unit tests for domain calculations
Integration tests for repositories/API where valuable
Regression tests for momentum and analytics rules
Run tests before completion
```

## 26.9. security-review

Check:

```text
JWT
password hashing
authorization
user ownership
input validation
rate limiting
CORS
secret handling
health data access
```

## 26.10. code-review

Review:

```text
correctness
maintainability
duplication
naming
complexity
performance
security
tests
```

---

# 27. MCP strategy

MCP servers add tools and context to the agent. Too many MCP servers can consume context and reduce reliability, so enable only the ones needed for the current project phase. OpenCode explicitly warns about this trade-off. citeturn269525search5

## 27.1. Context7 — recommended

Purpose:

```text
current library documentation
API references
version-aware framework usage
```

Useful for:

```text
Spring
Expo
React Native
TanStack Query
Hibernate
PostgreSQL
Redis
```

## 27.2. Expo MCP — recommended

Purpose:

```text
Expo SDK context
simulator interaction
React Native DevTools
visual verification
screenshots
interaction testing
```

Expo's official MCP documentation describes autonomous code → screenshot → interaction → verification loops for supported AI tools. citeturn269525search2

## 27.3. GitHub MCP — useful, but enable deliberately

Use for:

```text
issues
PRs
repository context
code review workflows
```

Do not give destructive repository permissions unnecessarily.

OpenCode notes that some MCPs, including GitHub, can consume substantial context, so enable them when needed rather than blindly keeping every tool active. citeturn269525search12

## 27.4. Figma MCP — recommended for UI phase

Purpose:

```text
design context
components
variables
layout
Code Connect mappings
selected-frame-to-code workflows
```

Use it primarily when designing/implementing UI rather than in every backend session. Official Figma docs describe these capabilities and recommend the remote server for most users, subject to client support. citeturn269525search0turn269525search1

## 27.5. Avoid MCP bloat

Default project MCP set:

```text
Context7
Expo MCP
GitHub MCP
Figma MCP (UI phase)
```

Do not add:

```text
random browser MCPs
multiple overlapping documentation MCPs
multiple code search MCPs
multiple task-management MCPs
```

unless a concrete need appears.

---

# 28. Coding-agent permissions and safety

The agent may:

```text
read source files
edit source files
run local tests
run build commands
create branches
create commits
inspect git diff
use approved MCPs
```

The agent should require explicit user approval for:

```text
production database destructive operations
force push
deleting important files with unclear intent
rewriting architecture
adding major infrastructure
changing core product metrics
```

Never expose secrets in logs or commit them to git.

---

# 29. Repository structure

Recommended monorepo:

```text
personal-progress-system/
│
├── apps/
│   └── mobile/
│
├── services/
│   └── backend/
│
├── packages/
│   └── shared-types/       # optional, only if useful
│
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── api/
│   ├── analytics/
│   └── ui/
│
├── infra/
│   ├── docker/
│   └── railway/
│
├── .opencode/
│   └── skills/
│
├── docker-compose.yml
├── README.md
└── AGENTS.md
```

Do not create a shared package simply because a monorepo allows it. Introduce it only when duplication is real.

---

# 30. AGENTS.md / AI instructions

The root `AGENTS.md` must tell the coding agent:

1. Read this specification first.
2. Never change product invariants silently.
3. Prefer minimal changes.
4. Inspect existing code before implementing.
5. Run relevant tests.
6. Keep commits small.
7. Explain architectural changes before making them.
8. Do not add dependencies without justification.
9. Use Context7 when a current external API/framework detail is uncertain.
10. Use Expo MCP for visual verification when working on mobile UI.
11. Use Figma as design source of truth for major UI changes.
12. Ask for explicit approval before destructive or architectural changes.

---

# 31. MVP scope

## MUST HAVE

### Local onboarding and data ownership

```text
no account, email or password
short optional personalization questions
device-local persistence and migrations
versioned export/import backup
local data deletion with explicit confirmation
```

### Goals

```text
create goal
create area
create task
edit/archive
```

### Tracking

```text
start timer
finish session
manual duration
result note
skip reason
```

### Habits

```text
create habit
daily entry
minimum/normal target
```

### Momentum

```text
daily score
trend
streak
heatmap
```

### Dashboard

```text
today
current plan
current momentum
week summary
```

### Weekly report

```text
total time
by area
best day
best time
basic comparison vs previous week
```

### Schedule

```text
weekly time windows
```

### Recovery

```text
basic rule-based activation
minimum plan
```

## NOT MVP

```text
Huawei native integration
Kafka
ML
social features
leaderboards
complex RPG gamification
microservices
AI chatbot
calendar integrations
```

---

# 32. Version 1.1

```text
Huawei sleep sync
Huawei workout sync
Health context
X→Y correlations
richer weekly reports
personal baselines
notification engine
```

---

# 33. Version 2

```text
Kafka
Event-driven analytics
Automatic insight generation
Advanced recommendation engine
Calendar integration
Multi-device sync
Data export
Advanced result/project tracking
```

---

# 34. Development phases

## Phase 0 — Foundation

```text
repository
README
AGENTS.md
OpenCode skills
Docker Compose
CI skeleton
backend skeleton
mobile skeleton
```

## Phase 1 — Data model

```text
Local Workspace / Profile
Goal
Area
Task
Work Session
Habit
Schedule
```

## Phase 2 — Local-first foundation

```text
SQLite schema + migrations
repository ports/adapters
onboarding state
export/import backup
local data lifecycle
```

## Phase 3 — Tracking

```text
timer
manual sessions
result notes
skip reasons
habit entries
```

## Phase 4 — Momentum

```text
algorithm
snapshots
trend
streak
heatmap
```

## Phase 5 — Dashboard

```text
Today
Progress
History
Goals
```

## Phase 6 — Analytics

```text
weekly report
best day
best hours
time allocation
baseline
```

## Phase 7 — Recovery

```text
activation rules
minimum-day plan
re-entry flow
```

## Phase 8 — UI polish

```text
Figma design system
Figma MCP
component extraction
Expo MCP visual verification
accessibility
```

## Phase 9 — Production

```text
native build/distribution
GitHub Actions
local migration/backup verification
privacy and data-loss QA
optional stateless AI relay only if required
```

## Phase 10 — Huawei

```text
native module
permissions
sleep sync
workout sync
privacy checks
```

## Phase 11 — Kafka

Only if event-driven requirements are now justified.

---

# 35. Example implementation backlog

The actual implementation should be split into small tasks.

```text
P001 — Initialize monorepo
P002 — Add AGENTS.md
P003 — Add OpenCode skills
P004 — Initialize Spring Boot backend
P005 — Initialize Expo mobile
P006 — Configure Docker Compose
P007 — Configure PostgreSQL
P008 — Configure Flyway
P009 — Configure CI

A001 — User entity
A002 — User repository
A003 — Registration API
A004 — Login API
A005 — JWT filter
A006 — Refresh token flow

G001 — Goal entity
G002 — Area entity
G003 — Task entity
G004 — Goal CRUD
G005 — Task CRUD

T001 — Work session entity
T002 — Start session API
T003 — Complete session API
T004 — Manual session API
T005 — Skip reason API

M001 — Define Momentum formula
M002 — Momentum calculator
M003 — Daily snapshot
M004 — Trend calculations
M005 — Streak calculation
M006 — Contribution heatmap

AN001 — Weekly aggregation
AN002 — Best-day calculation
AN003 — Best-time calculation
AN004 — Time allocation
AN005 — Baseline calculation
AN006 — X→Y pattern engine

R001 — Recovery activation
R002 — Recovery plan
R003 — Recovery completion

UI001 — Create design tokens
UI002 — Create typography
UI003 — Build navigation shell
UI004 — Build Today screen
UI005 — Build Momentum component
UI006 — Build Progress screen
UI007 — Build Analytics screen
UI008 — Build Goals screen
UI009 — Build History
UI010 — Add loading/error/empty states

H001 — Health integration abstraction
H002 — Native module skeleton
H003 — Huawei permissions
H004 — Sleep sync
H005 — Workout sync

K001 — Domain event abstraction
K002 — Kafka integration
K003 — Momentum consumer
K004 — Analytics consumer
```

The backlog is intentionally sequential. An AI agent should not jump to K001 while foundational tracking and analytics are unstable.

---

# 36. Definition of Done

A feature is Done when:

```text
[ ] requirement implemented
[ ] correct module/layer
[ ] tests added where appropriate
[ ] relevant test suite passes
[ ] build passes
[ ] migrations included if schema changed
[ ] DTO/API contract checked
[ ] authorization checked
[ ] mobile states handled if UI feature
[ ] loading/error/empty states handled
[ ] no unnecessary dependencies
[ ] git diff reviewed
[ ] documentation updated if behavior changed
```

For UI features additionally:

```text
[ ] matches approved Figma design
[ ] works on intended screen sizes
[ ] visual verification performed
[ ] accessibility basics checked
```

---

# 37. Rules for Momentum implementation

Before implementation, create a dedicated document:

```text
/docs/analytics/momentum-spec.md
```

It must define:

```text
inputs
weights
normalization
caps
minimum-day rules
recovery contribution
rolling trends
algorithm versioning
examples
edge cases
```

AI must never invent a new formula during coding tasks.

---

# 38. Rules for analytics implementation

All analytics should include:

```text
source data
calculation
sample size
period
comparison baseline
```

Example response model:

```json
{
  "metric": "deep_work_minutes",
  "condition": "sleep_7_to_8h",
  "comparison": "sleep_under_6h30",
  "observations": 23,
  "periodDays": 56,
  "differencePercent": 31.4,
  "interpretation": "observed association"
}
```

Never expose fabricated confidence intervals or significance values.

---

# 39. Timezone rules

The user lives in a configurable timezone.

All persisted event timestamps should use a consistent absolute representation.

Daily boundaries, streaks, weekly reports and schedule calculations must use the user's configured timezone.

Never assume server timezone equals user timezone.

---

# 40. Data privacy

Store only data that has a product purpose.

Health data should follow least-privilege collection.

Do not store raw external payloads indefinitely unless required.

Where raw payloads are retained:

```text
access controlled
short retention where possible
hash/version for deduplication
```

Provide eventual data deletion/export capability.

---

# 41. Testing strategy

## Backend

```text
Unit
Integration
API/controller
security/authorization
```

Backend coverage remains a migration safety net while legacy backend adapters
exist; it is not a release dependency after all core repositories are local.

Priority tests:

```text
Momentum formula
Streak transitions
Recovery activation
Daily timezone boundaries
Weekly aggregation
X→Y sample suppression
Local migration and referential integrity
Backup validation and atomic import
```

## Mobile

```text
component tests where useful
navigation tests
state tests
critical interaction tests
Expo visual verification
```

## End-to-end

At least the critical journey:

```text
complete or skip onboarding questions
→ create goal
→ create task
→ run session
→ complete session
→ Momentum updates
→ weekly report reflects session
→ export backup
→ restore backup into a clean local database
```

---

# 42. Observability

MVP:

```text
structured logs
request IDs
error tracking
basic health endpoint
```

Later:

```text
metrics
tracing
performance dashboards
```

Do not log passwords, JWTs, health payloads or other secrets.

---

# 43. Important architectural decisions

## ADR-001

**Modular monolith instead of microservices.**

## ADR-002

**Superseded by ADR-010: device-local storage is product source of truth.**

PostgreSQL remains a legacy migration aid only while backend repositories are
still in use.

## ADR-003

**Momentum and Historical Progress are separate concepts.**

## ADR-004

**Analytics starts rule-based / SQL-first.**

## ADR-005

**Huawei integration is an optional native integration layer, not a core dependency of MVP.**

## ADR-006

**Superseded by ADR-010: the native app is the production runtime.**

Any future hosting choice applies only to optional stateless network
capabilities and requires a separate decision.

## ADR-007

**OpenCode is the primary coding agent.**

## ADR-008

**DeepSeek is the default cost-efficient coding model.**

## ADR-009

**Figma is UI source of truth; Expo MCP is used for implementation verification where supported.**

## ADR-010

**PPS is accountless and local-first: device-local data is authoritative;
backup/transfer uses explicit versioned export/import; cloud sync is absent.**

---

# 44. External tool / documentation references

These URLs are references for the coding agent; always prefer the latest official documentation at implementation time.

- OpenCode documentation: https://opencode.ai/docs
- OpenCode MCP servers: https://opencode.ai/v2/docs/mcp-servers
- OpenCode skills: https://opencode.ai/docs/skills
- DeepSeek OpenCode integration: https://api-docs.deepseek.com/quick_start/agent_integrations/opencode/
- DeepSeek pricing: https://api-docs.deepseek.com/quick_start/pricing/
- Expo MCP: https://docs.expo.dev/mcp/
- Expo development builds: https://docs.expo.dev/develop/development-builds/
- Expo Modules API: https://docs.expo.dev/modules/overview/
- Figma MCP: https://developers.figma.com/docs/figma-mcp-server/
- Figma MCP tools: https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/
- Railway: https://docs.railway.com/
- Spring Boot: https://docs.spring.io/spring-boot/
- Spring Security: https://docs.spring.io/spring-security/
- PostgreSQL: https://www.postgresql.org/docs/
- Flyway: https://documentation.red-gate.com/flyway/
- Redis: https://redis.io/docs/
- Kafka: https://kafka.apache.org/documentation/
- Huawei Health / Health Kit: https://developer.huawei.com/consumer/en/hms/huaweihealth/

---

# 46. AI-assisted habit creation and personalization\n\n## 46.1. Core UX principle\n\nCreating a habit must feel like describing an intention, not filling out a database form.\n\nThe default path is:\n\n```text\n+ Add\n   ↓\nUser writes what they want to do\n   ↓\nAI extracts intent, target, frequency and context\n   ↓\nAI proposes a habit\n   ↓\nAI proposes realistic schedule slots\n   ↓\nUser confirms or edits\n   ↓\nHabit + schedule are saved\n```\n\nManual advanced configuration remains available, but it is not the default.\n\n## 46.2. Natural-language creation\n\nExample input:\n\n```text\nХочу учить Spring Boot по часу 4 раза в неделю, лучше днем, потому что вечером часто тренируюсь.\n```\n\nExpected interpretation:\n\n```text\nTitle: Spring Boot study\nMeasurement: TIME\nNormal target: 60 min\nFrequency: 4 / week\nPreference: daytime\nConstraint: avoid evening workout period\nArea: Spring Boot (if an existing matching area is available)\n```\n\nThe AI must not silently create or modify the record. It produces a structured proposal.\n\n## 46.3. Natural-language availability input\n\nThe user can describe free time in ordinary text, including irregular schedules, constraints, preferences and exceptions.\n\nExamples:\n\n```text\nПонедельник свободен с 13 до 16. Во вторник после 13 свободен, но вечером тренировка. В среду свободен с 11 до 15 и с 17:30 до 21. В четверг только с 14 до 18.\n```\n\nOr:\n\n```text\nЗавтра пары до двух, домой приеду к трем. После этого есть около двух часов, но я буду уставший, поэтому сложную Java лучше не ставить.\n```\n\nOr:\n\n```text\nПо будням могу заниматься, но понедельник и среда вечером заняты. В субботу могу делать длинную сессию. В воскресенье хочу отдыхать.\n```\n\nThe system should extract:\n\n```text\nAVAILABLE WINDOWS\nPREFERRED WINDOWS\nAVOID WINDOWS\nFIXED COMMITMENTS\nENERGY PREFERENCES\nDURATION CONSTRAINTS\nRECURRING RULES\nONE-OFF EXCEPTIONS\n```\n\n## 46.4. Availability Profile\n\nThe existing `Schedule Window` entity remains the persisted representation of availability. Version 3.0 adds richer semantics through structured constraints.\n\nRecommended conceptual model:\n\n```text\nAvailabilityProfile\n├── recurring_windows\n├── fixed_commitments\n├── preferred_windows\n├── avoided_windows\n├── energy_periods\n├── one_off_exceptions\n└── source_metadata\n```\n\nPossible source metadata:\n\n```text\nMANUAL\nNATURAL_LANGUAGE\nIMPORTED_CALENDAR\nDERIVED_FROM_BEHAVIOR\n```\n\n`DERIVED_FROM_BEHAVIOR` is advisory only and should require confirmation before becoming a persistent user preference.\n\n## 46.5. Availability is not the same as preference\n\nThe planner must distinguish: \n\n```text\nAVAILABLE\n= the user can physically do the activity.\n\nPREFERRED\n= the user would rather do it here.\n\nAVOID\n= the user does not want the activity here.\n\nFIXED\n= something else already occupies this time.\n```\n\nA preferred window should not override a fixed commitment. An available window should not be treated as preferred unless the user or system has evidence for that preference.\n\n## 46.6. Proposal UI\n\nThe AI response should be compact and editable.\n\nExample:\n\n```text\nI understood:\n\nSpring Boot\n60 min · 4x/week\nGoal → Junior Java Backend\n\nSuggested times:\nMon 14:00–15:00\nTue 14:00–15:00\nWed 12:00–13:00\nSat 11:00–12:00\n\nWhy:\nThese are your longer daytime windows and avoid your known evening commitments.\n\n[ Create ]   [ Edit ]\n```\n\nThe user must be able to modify individual fields without restarting the creation flow.\n\n## 46.7. No silent scheduling\n\nThe AI must never silently:\n\n```text\nmove an existing habit\nchange a target\nadd a recurring schedule\ndelete a slot\nchange a goal association\nadd a reminder\n```\n\nwithout explicit user confirmation.\n\n## 46.8. Planning should be constraint-aware\n\nA schedule proposal should consider, in order:\n\n```text\n1. Fixed commitments / hard constraints\n2. Existing scheduled work\n3. User's explicit avoid windows\n4. Required habit frequency\n5. Available windows\n6. Preferred windows\n7. Current capacity / energy\n8. Personal historical success patterns\n9. Spacing between demanding sessions\n```\n\nThe exact scoring implementation may be rule-based in MVP. AI may interpret user intent and explain proposals; it must not invent unavailable time slots.\n\n## 46.9. Planning algorithm — MVP\n\nThe backend should generate candidate slots from structured data. A candidate is valid only if it satisfies hard constraints.\n\nConceptual flow:\n\n```text\nraw user text\n   ↓\nAI parser\n   ↓\nstructured availability + habit intent\n   ↓\nvalidation\n   ↓\ncandidate time windows\n   ↓\nconstraint filtering\n   ↓\nrule-based scoring\n   ↓\nAI explanation / presentation\n   ↓\nuser confirmation\n```\n\nThe AI parser should not be the source of truth for calendar arithmetic. Dates, overlaps, duration and recurrence validation belong to deterministic application logic.\n\n## 46.10. Example scoring dimensions\n\nA candidate slot may receive normalized scores for:\n\n```text\nconstraint_fit\npreference_fit\nenergy_fit\nhistorical_success\nspacing_quality\ncontext_switch_cost\n```\n\nThese are planning features, not a user-facing single "AI score". The app should prefer explainable scheduling decisions.\n\n---\n\n# 47. Adaptive personalization over time\n\n## 47.1. Personalization has three stages\n\n### Stage A — User declared\n\nUse what the user explicitly says:\n\n```text\n"I prefer studying in the afternoon."\n"Don't schedule anything after training."\n```\n\nThis is the highest-confidence input.\n\n### Stage B — Behavioral evidence\n\nAfter enough data, derive observations such as:\n\n```text\nThe user completes 78% of Java sessions scheduled 13:00–16:00.\nThe user completes 42% of Java sessions scheduled after 20:00.\n```\n\nThese are descriptive statistics, not psychological judgments.\n\n### Stage C — Confirmed preference\n\nThe app asks:\n\n```text\nYou usually finish Java sessions in the afternoon.\nUse afternoon as your preferred window for new Java sessions?\n\n[ Use it ] [ Keep current settings ]\n```\n\nOnly after confirmation should the preference be persisted as an explicit preference.\n\n## 47.2. Personal baseline\n\nPlanning should learn the user's realistic capacity instead of assuming idealized targets.\n\nExample:\n\n```text\nConfigured target: 90 min\nObserved median completed session: 52 min\nObserved successful window: 13:00–17:00\n```\n\nPossible suggestion:\n\n```text\nYour current typical Java session is around 50–55 minutes.\nKeep 90m as the normal target or set a 20m minimum and ~60m normal target?\n```\n\nNever silently downgrade a user's target.\n\n## 47.3. Habit-level personalization\n\nDifferent habits may have different preferred windows.\n\nExample:\n\n```text\nJava deep work → afternoon\nEnglish listening → evening\nAlgorithms → weekend morning\nTraining → fixed schedule\n```\n\nDo not create a single global "best time" that overrides habit-specific patterns.\n\n---\n\n# 48. Unified quick-create UX\n\n## 48.1. Default Add flow\n\n```text\nToday\n  ↓\n+ Add\n  ↓\nWhat do you want to work on?\n  ↓\nNatural-language input\n  ↓\nAI proposal\n  ↓\nConfirm\n```\n\n## 48.2. Input examples\n\n```text\n"Учить английский 30 минут после учебы."\n"LeetCode по 2 задачи по будням."\n"По субботам хочу 2 часа работать над проектом."\n"Хочу читать перед сном, но не позже 23:00."\n```\n\nThe parser should support Russian first in the target UX, with language-agnostic domain representation.\n\n## 48.3. Quick edit\n\nEvery habit card should expose:\n\n```text\nStart\nPause\nComplete\nQuick edit\nMore\n```\n\nQuick edit may use short natural-language commands or a compact UI.\n\n## 48.4. Advanced settings\n\nThe full form remains available behind `Advanced`. It contains all fields necessary for precise control.\n\nThe advanced form is a fallback, not the primary experience.\n\n---\n\n# 49. Profile and personalization UX\n\n## 49.1. Profile tab\n\nProfile is a first-class navigation destination.\n\nRecommended structure:\n\n```text\nProfile\n├── Identity\n├── Goals\n├── Habits & routines\n├── Availability\n├── Planning preferences\n├── Integrations\n└── Privacy & data\n```\n\n## 49.2. Account\n\nMVP account capabilities:\n\n```text\nRegistration\nLogin\nRefresh session\nLogout\nChange password\nAccount deletion\nData export\n```\n\nAuthentication remains separate from productivity domain logic.\n\n## 49.3. Planning preferences\n\nExamples:\n\n```text\nPreferred productive periods\nPreferred session length\nAvoid late-evening work\nMinimum-day behavior\nReminder defaults\nFeedback tone\n```\n\nThese settings should be optional.\n\n## 49.4. Personalization transparency\n\nWhen a recommendation is influenced by observed behavior, show the basis when useful:\n\n```text\nBased on your last 20 sessions...\n```\n\nAvoid pretending the AI "knows" the user beyond the available data.\n\n---\n\n# 50. AI architecture and contracts\n\n## 50.1. Responsibilities\n\nAI may:\n\n```text\ninterpret natural-language intent\nextract schedules and constraints\npropose habit configuration\npropose candidate plans\nexplain recommendations\nsummarize personal patterns\nconvert free-form edits into structured change requests\n```\n\nAI must not be the authority for:\n\n```text\ncalendar arithmetic\nrecurrence correctness\nconflict detection\nMomentum formula\nhistorical metrics\nownership / permissions\nauthorization\nhealth-data access\n```\n\n## 50.2. Structured parser output\n\nThe model should return schema-validated JSON conceptually similar to:\n\n```json\n{\n  "intent": {\n    "title": "Study Spring Boot",\n    "measurementType": "TIME",\n    "normalTarget": 60,\n    "minimumTarget": null,\n    "frequency": {\n      "type": "TIMES_PER_WEEK",\n      "value": 4\n    }\n  },\n  "availability": {\n    "available": [],\n    "preferred": [],\n    "avoid": [],\n    "fixed": []\n  },\n  "constraints": [],\n  "suggestedArea": "Spring Boot"\n}\n```\n\nThe backend validates this object before applying any change.\n\n## 50.3. Plan proposal object\n\nConceptual DTO:\n\n```text\nPlanProposal\nid\nuser_id\nsource_input\nparsed_intent\ncandidate_slots\nexplanation\nexpires_at\nstatus\ncreated_at\n```\n\nStatuses:\n\n```text\nPENDING\nACCEPTED\nEDITED\nREJECTED\nEXPIRED\n```\n\n## 50.4. Change proposal object\n\nNatural-language edits should become explicit diffs:\n\n```text\nChangeProposal\n- target_entity\n- entity_id\n- requested_changes\n- validation_result\n- before_snapshot\n- after_snapshot\n- user_confirmation\n```\n\nThis improves auditability and prevents accidental destructive edits.\n\n## 50.5. Prompt context discipline\n\nDo not send the entire user database to the model for every interaction. Provide only the context needed for the request, such as:\n\n```text\ncurrent habit\nrelated goal / area\nrelevant availability\ncurrent schedule\nrecent planning preferences\nsmall relevant behavioral summary\n```\n\nSensitive health data should not be included in AI prompts unless there is an explicit product reason and the user has appropriate consent.\n\n---\n\n# 51. API additions for AI planning\n\nBase path remains `/api/v1`.\n\nRecommended endpoints:\n\n```text\nPOST   /ai/habit-proposals\nPOST   /ai/availability-parse\nPOST   /ai/plan-proposals\nPOST   /ai/change-proposals\nPOST   /ai/change-proposals/{id}/confirm\nPOST   /ai/change-proposals/{id}/reject\n\nGET    /availability\nPOST   /availability\nPATCH  /availability/{id}\nDELETE /availability/{id}\n\nGET    /planning/proposals\nPOST   /planning/proposals/{id}/accept\nPOST   /planning/proposals/{id}/reject\n```\n\nThe product may later consolidate these into domain-oriented endpoints; the important rule is that AI-generated changes are represented as proposals before mutation.\n\n---\n\n# 52. Data model additions\n\nRecommended additions:\n\n```text\nAvailabilityProfile\nAvailabilityRule\nFixedCommitment\nPlanningPreference\nPlanProposal\nChangeProposal\nHabitRevision\n```\n\n### HabitRevision\n\nUseful for preserving historical configuration and debugging personalization behavior:\n\n```text\nid\nhabit_id\nversion\nchanged_fields\nprevious_values\nnew_values\nsource\ncreated_at\n```\n\n`source` examples:\n\n```text\nUSER_UI\nUSER_NATURAL_LANGUAGE\nAI_PROPOSAL_CONFIRMED\nSYSTEM_MIGRATION\n```\n\n---\n\n# 53. MVP implementation scope for this feature\n\n## 53.1. MVP must include\n\n```text\nAccount + profile\nEditable habits\nNatural-language habit creation\nNatural-language availability input\nStructured AI proposal\nDeterministic schedule validation\nUser confirmation\nNatural-language habit edits\nRecurring availability windows\nSimple preferred / avoid windows\n\nBasic adaptive suggestions only after enough data exists\n```\n\n## 53.2. Defer until later\n\n```text\nCalendar provider sync\nComplex optimization solver\nAutomatic persistent preference changes\nPredictive capacity models\nAutonomous rescheduling\nCross-device scheduling negotiation\nAdvanced ML recommender\n```\n\nThe MVP should already feel intelligent without pretending to have a fully autonomous planner.\n\n---\n\n# 54. Testing requirements for AI personalization\n\nTesting must cover deterministic and model-assisted paths separately.\n\n## 54.1. Parser tests\n\nGiven text such as:\n\n```text\nВо вторник после 14 свободен, но после 19 тренировка.\n```\n\nverify that the structured output identifies:\n\n```text\nAVAILABLE Tuesday 14:00–19:00\nAVOID / FIXED after 19:00 depending on provided semantics\n```\n\n## 54.2. Conflict tests\n\nA proposed slot overlapping a fixed commitment must be rejected by deterministic backend validation even when an AI suggested it.\n\n## 54.3. Confirmation tests\n\nNo proposal may mutate the production schedule before explicit confirmation.\n\n## 54.4. Historical integrity tests\n\nEditing a habit must not mutate old Habit Entries, Work Sessions or historical Momentum snapshots.\n\n## 54.5. Hallucination tests\n\nThe AI must never create a time window that is absent from the structured availability context.\n\n## 54.6. Localization tests\n\nRussian natural-language inputs should be supported in MVP. Timezone and local date semantics must be deterministic.\n\n---\n\n# 55. OpenCode / AI coding instructions for personalization\n\nWhen implementing AI planning, the coding agent must follow this sequence:\n\n```text\nREAD PRODUCT RULES\n↓\nREAD DOMAIN TYPES / DTO SCHEMAS\n↓\nIMPLEMENT DETERMINISTIC VALIDATION FIRST\n↓\nIMPLEMENT AI ADAPTER\n↓\nVALIDATE AI OUTPUT\n↓\nIMPLEMENT PROPOSAL UI\n↓\nTEST CONFIRM / REJECT / EDIT\n↓\nRUN UNIT + INTEGRATION TESTS\n```\n\nNever put provider-specific AI calls directly into domain services. Hide them behind an application port/interface so the model provider can be changed.\n\nRecommended abstraction:\n\n```text\nNaturalLanguagePlanningService\n        ↓\nPlanningModelProvider\n        ↓\nDeepSeek / another provider\n```\n\nThe domain layer should consume validated structured objects, not raw model text.\n\n## 55.1. AI coding invariant\n\nThe coding agent must not weaken the following rule to simplify implementation:\n\n> **AI proposes; deterministic backend validates; user confirms; only then does the system mutate persisted planning data.**\n\n---\n\n# 56. Updated product loop\n\nThe complete intended product loop is now:\n\n```text\nUSER INTENT\n   ↓\nNATURAL LANGUAGE\n   ↓\nAI INTERPRETATION\n   ↓\nSTRUCTURED INTENT\n   ↓\nUSER'S REAL AVAILABILITY\n   ↓\nCONSTRAINT-AWARE PLAN\n   ↓\nUSER CONFIRMATION\n   ↓\nACTION / WORK SESSION\n   ↓\nRESULT\n   ↓\nMOMENTUM\n   ↓\nANALYTICS\n   ↓\nPERSONAL PATTERN\n   ↓\nBETTER PLAN\n```\n\nThis closes the original product loop: the application does not only record progress; it uses the user's stated goals, real schedule and observed behavior to help construct a realistic next action.\n\n---\n\n# 57. Version 3.0 acceptance criteria\n\nVersion 3.0 is considered product-complete for the personalization feature only when all of the following are true:\n\n```text\n[ ] User has an account and editable profile\n[ ] User can create a habit with minimal input\n[ ] User can describe a habit in natural language\n[ ] User can describe availability in natural language\n[ ] AI produces a structured proposal rather than directly mutating data\n[ ] Backend deterministically validates duration, recurrence and conflicts\n[ ] User can accept, edit or reject the proposal\n[ ] User can edit existing habits using natural language\n[ ] Historical activity remains immutable after habit edits\n[ ] Preferences are distinguished from hard availability constraints\n[ ] Behavioral personalization appears only with sufficient data\n[ ] AI never invents metrics, time windows or historical facts\n[ ] AI provider can be replaced without rewriting domain logic\n[ ] All critical flows have tests\n```\n\n# 45. Final AI instruction

When operating inside this repository, the coding agent must follow this priority order:

```text
1. User's explicit current instruction
2. This specification
3. Product-specific skills
4. Existing architecture and tests
5. Framework/library documentation via approved MCP
6. Agent assumptions
```

If a lower-priority source conflicts with a higher-priority source, the lower-priority assumption must not silently override it.

When uncertain about a current framework/API behavior, consult official documentation through Context7 or the relevant official MCP/source before inventing an API.

When uncertain about product behavior, inspect `/docs` and the existing code before creating a new rule.

When a change could alter a core invariant, stop and require explicit user direction rather than silently redefining the product.

**The goal is not to maximize the amount of code. The goal is to build a coherent product whose implementation, analytics and architecture remain understandable six months later.**
