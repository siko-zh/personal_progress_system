# Personal Progress System — Product, UX, Architecture & AI Coding Specification

**Версия:** 3.4
**Дата:** 31 декабря 2026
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

## 0.6. Version 3.2 amendment — Track as the single grouping level

По решению владельца продукта (14 октября 2026, по итогам UX-аудита) верхний
уровень группировки называется **Трек** (EN: Track). Это изменение имеет
приоритет над §4.2–§4.4, §13.3, §13.7, §31 и §5.2 в части, которая им
противоречит.

1. Трек — долгосрочное направление внимания: Java, Диплом, English. Он
   группирует привычки, задачи и сессии, чтобы было видно, над чем шла работа
   за неделю и за всё время (§0.2, §10.2). Срок и завершение — необязательны.
2. Area / Skill больше не показывается пользователю как второй уровень.
   Существующие записи area сохраняются и продолжают связывать старые
   привычки и задачи с треком; новые записи привязываются к треку напрямую.
3. Внутренние имена (`goals`, `goal_id`, `LocalGoal`) не переименовываются:
   «Трек» — пользовательский термин сущности Goal.
4. Трек можно архивировать: история сохраняется, архивный трек не участвует
   в Momentum.
5. Momentum считает охват треков за скользящие 7 дней (алгоритм v1.1,
   `docs/analytics/momentum-spec.md`).
6. Без настроенного AI relay точки входа в AI не показываются; ручные
   сценарии остаются основными.

## 0.7. Version 3.3 amendment — Personal Progress 2 design, track color, track streak

По решению владельца продукта (19 ноября 2026) источник дизайна mobile — дизайн-
система **Personal Progress 2** (claude.ai artifact «Personal Progress 2») и
холст «Personal Progress — компактный редизайн» (финальные артборды: светлая и
тёмная тема). Изменение имеет приоритет над §5.4, §13 и прежними UX-решениями
в части, которая им противоречит.

1. Компактный масштаб: заголовок экрана 22 px, заголовки секций 15 px жирным
   со счётчиком справа, кнопки 44 / 40 / 32 px, скругление карточек 12 px,
   нижняя панель прикреплена к краю (64 px).
2. «Сегодня» — план в порядке времени: одна карточка «Сейчас» (единственная
   залитая акцентом поверхность), строки плана, привычки без времени — плитками
   «Без времени в плане». Ничего не показывается дважды.
3. Темп на «Сегодня» — число и шкала из 10 сегментов (отметки 40 и 70) с
   разбивкой «Сегодня по трекам». Заменяет решение UXB010 «Темп одной строкой».
   Формула Momentum не меняется.
4. У трека есть цвет из палитры 8 цветов без синего (teal, green, amber,
   orange, rose, violet, brown, slate). Синий — только акцент «следующего
   шага». Хранится ключ палитры, не hex. Цвет всегда идёт вместе с названием.
5. Общая серия «Подряд: N дней» заменяется стриком по треку (§5.4). Стрик —
   вторичная механика (§1.1), не входит в Momentum (§1.2) и по умолчанию
   выключен у каждого трека.

## 0.8. Version 3.4 amendment — Bright style: tactile surfaces, saturated tracks, motion

По решению владельца продукта (28 декабря 2026) mobile получает яркий тактильный
стиль. Эталон вида и движения — интерактивное демо
`docs/product/design/bright-style-demo.html` (8 экранов, светлая и тёмная тема).
Изменение имеет приоритет над §0.7 (пп. 1, 2, 4) и §13.1 только в части внешнего
вида. Состав экранов, порядок блоков, данные и формулы не меняются.

1. **Объём.** Карточки, кнопки, плитки и строки действий имеют толстую нижнюю
   грань более тёмного тона. При нажатии элемент опускается на грань, а соседние
   элементы не сдвигаются. Скругление карточек 18 px, кнопок 14 px; высота кнопок
   48 / 40 / 32 px без учёта грани.
2. **Цвет действия — жёлтый** (`accentCta*`): главная кнопка экрана и кнопка «+».
   Синий остаётся цветом карточки «Сейчас», чисел, ссылок и выбранного состояния.
   На одном экране не больше одной крупной жёлтой кнопки.
3. **Треки** сохраняют 8 ключей палитры, но у каждого есть сочная заливка, грань
   и тёмный текст на заливке (`track*Fill`, `track*Edge`, `track*On`). Цвет трека
   всегда идёт вместе с названием.
4. **Шрифт** — Nunito (кириллица, лицензия SIL OFL), файлы лежат в приложении.
5. **Движение сообщает о результате действия**, а не украшает: пружина и частицы
   на отметке, заполнение полосы дня и шкалы Темпа, докручивание чисел, рост
   столбиков, каскад на экране завершения сессии. Анимация не задерживает
   действие и не перехватывает нажатия: кнопка доступна сразу. Большой салют
   только у завершённой сессии и полностью выполненного плана дня.
6. **Системная настройка «Уменьшить движение»** отключает пружины, частицы и
   бесконечные анимации; конечное состояние показывается сразу.
7. Контраст текста не ниже 4.5:1 в обеих темах, в том числе на заливках треков.
8. Не меняются §1.1, §1.2 и §1.7: формула Momentum, вторичность стрика, запрет на
   XP, валюту, персонажа, магазин наград и рейтинги. Пропуск по-прежнему
   показывается спокойно: без красного, «0 дней» и вины.
9. Чужие материалы (Open UI, Duolingo и другие) — источник идей поведения.
   Их код, графика, персонажи и записи в продукт не копируются.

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

> v3.2 (§0.6): в интерфейсе — **Трек**, долгосрочное направление внимания;
> `target_date` и завершение необязательны.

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

> v3.2 (§0.6): legacy / внутренняя сущность. Не показывается пользователю и не
> создаётся из интерфейса; существующие записи сохраняются ради связей.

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

Веса задаются только в `docs/analytics/momentum-spec.md` и в одном модуле
алгоритма с номером версии, а не разбрасываются по экранам. После перехода на
local-first (§0.5) этот модуль находится в mobile app, отдельной backend
конфигурации нет.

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

### 5.4.1. Стрик по треку (v3.3, заменяет общую серию)

Правила — детерминированный код, стрик, рекорд и заморозки пересчитываются
из истории и не хранятся.

1. **Норма недели.** У трека — «Сколько дней в неделю»: 1–7 или «Без стрика»
   (по умолчанию у новых и существующих треков). Без нормы стрик не считается
   и не показывается.
2. **День с работой по треку** — тот же признак активности трека, что у
   Momentum v1.1: сессия через задачу или привычку трека, ручная запись
   работы, отметка привычки трека (включая минимум), завершённая задача трека.
3. **Неделя** — календарная, пн–вс, в часовом поясе пользователя. Неделя
   выполнена, если дней с работой ≥ нормы. Проверка — по завершении недели
   (ночь с воскресенья на понедельник); текущая неделя не может «провалиться».
4. **Первая неделя** стрика: норма ограничена числом дней, оставшихся до конца
   недели, считая день старта (старт в пятницу при норме 3 → 3; в субботу → 2).
5. **Длина стрика** — календарные дни подряд, включая дни отдыха, от первого
   дня с работой до сегодня, пока все завершённые недели выполнены.
6. **Заморозки.** +1 заморозка за каждые 4 выполненные недели подряд, держать
   можно не больше 2. Невыполненная неделя тратит заморозку автоматически,
   стрик продолжается. Без заморозки стрик заканчивается; новый начинается с
   первого следующего дня с работой. Рекорд — самый длинный стрик трека.
7. **Смена нормы** действует с текущей недели (с ограничением, как в первой
   неделе); прошлые недели считаются по норме, которая действовала тогда.
   Поэтому норма хранится как история изменений, а не одно поле.
8. **Без давления:** никакого красного, «0 дней» и «стрик сгорел». После
   конца стрика — «Новый стрик начнётся с первого дня работы», рекорд
   сохраняется. Подсказка на «Сегодня» — одна тихая строка, только когда
   норма под угрозой: нужно > 0 и (дней осталось, включая сегодня) − нужно ≤ 1.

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

Навигация v3.2: Сегодня · Статистика · «+» · Календарь · Прогресс. Треки
открываются из «Прогресса» (ссылка «Все треки») и с карточки «Сейчас»;
профиль — через аватар на «Сегодня».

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

Hierarchy (v3.2, §0.6 — экран «Треки», один уровень):

```text
Track
 ├── Habit
 ├── Habit
 └── Task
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

Use Figma MCP for design context and code/component mapping where useful. Official Figma documentation supports extracting design context, generating code from selected frames, creating/updating native Figma content and Code Connect mappings.

Important: Figma MCP availability depends on the supported client list. Verify OpenCode compatibility at implementation time; if direct Figma MCP support is unavailable, keep Figma as the manual design source of truth rather than forcing an unsupported integration.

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

## ML

Do not use ML initially.

First accumulate reliable user data. Determine later whether statistical rules are sufficient.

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

## 23.1. First release (owner decision, 31 December 2026)

Local notifications only: the phone shows them itself, without a server,
an account or network access. Three kinds, each with its own switch, all off
until the owner turns them on:

```text
PLAN_START      10 minutes before a planned action with a start time
FOCUS_END       the planned focus time (or a Pomodoro phase) is over
EVENING_HABITS  once in the evening, only if habits of the day are still open
```

Rules:

- Quiet hours (default 22:00–08:00) and a daily limit (default 5) apply to
  PLAN_START and EVENING_HABITS. FOCUS_END was started by the user, so neither
  applies to it. Only reminders that could have been shown use up
  the limit.
- A notification that would fall into quiet hours is dropped, not moved.
- Notifications are planned at most 7 days ahead: an app that is not opened
  goes quiet by itself.
- Done, skipped, moved or deleted actions lose their notification, also one
  already on the screen. So does an action the user has started early.
- Calm wording: no guilt, no streak threats, no "you missed".
- Tapping a notification opens the matching screen and never changes data.
- Times follow `workspace.timezone`; the calculation is deterministic local code.
- Settings belong to the device and are not part of the backup.

WEEKLY_REPORT, INSIGHT and RECOVERY notifications are deferred.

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

DeepSeek officially documents OpenCode integration and current OpenCode setup.

Current DeepSeek pricing should be checked at implementation time because prices can change; the official pricing documentation should be treated as the source of truth.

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

OpenCode supports project skills under the `.opencode/skills/<name>/SKILL.md` convention. Skills should provide task-specific instructions and should be loaded only when relevant.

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

MCP servers add tools and context to the agent. Too many MCP servers can consume context and reduce reliability, so enable only the ones needed for the current project phase. OpenCode explicitly warns about this trade-off.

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

Expo's official MCP documentation describes autonomous code → screenshot → interaction → verification loops for supported AI tools.

## 27.3. GitHub MCP — useful, but enable deliberately

Use for:

```text
issues
PRs
repository context
code review workflows
```

Do not give destructive repository permissions unnecessarily.

OpenCode notes that some MCPs, including GitHub, can consume substantial context, so enable them when needed rather than blindly keeping every tool active.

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

Use it primarily when designing/implementing UI rather than in every backend session. Official Figma docs describe these capabilities and recommend the remote server for most users, subject to client support.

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

### Tracks (v3.2 §0.6; ранее Goals)

```text
create track
create task linked to a track
edit/archive track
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
X→Y correlations
richer weekly reports
personal baselines
notification engine
```

---

# 33. Version 2

```text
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
```

The backlog is intentionally sequential.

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

**Dropped (2026-11-25): Huawei Health integration (Phase 10) and Kafka (Phase 11) removed as out of scope for the personal local-first app.**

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

---

# 46. AI-assisted habit creation and personalization

## 46.1. Core UX principle

Creating a habit must feel like describing an intention, not filling out a database form.

The default path is:

```text
+ Add
   ↓
User writes what they want to do
   ↓
AI extracts intent, target, frequency and context
   ↓
AI proposes a habit
   ↓
AI proposes realistic schedule slots
   ↓
User confirms or edits
   ↓
Habit + schedule are saved
```

Manual advanced configuration remains available, but it is not the default.

## 46.2. Natural-language creation

Example input:

```text
Хочу учить Spring Boot по часу 4 раза в неделю, лучше днем, потому что вечером часто тренируюсь.
```

Expected interpretation:

```text
Title: Spring Boot study
Measurement: TIME
Normal target: 60 min
Frequency: 4 / week
Preference: daytime
Constraint: avoid evening workout period
Area: Spring Boot (if an existing matching area is available)
```

The AI must not silently create or modify the record. It produces a structured proposal.

## 46.3. Natural-language availability input

The user can describe free time in ordinary text, including irregular schedules, constraints, preferences and exceptions.

Examples:

```text
Понедельник свободен с 13 до 16. Во вторник после 13 свободен, но вечером тренировка. В среду свободен с 11 до 15 и с 17:30 до 21. В четверг только с 14 до 18.
```

Or:

```text
Завтра пары до двух, домой приеду к трем. После этого есть около двух часов, но я буду уставший, поэтому сложную Java лучше не ставить.
```

Or:

```text
По будням могу заниматься, но понедельник и среда вечером заняты. В субботу могу делать длинную сессию. В воскресенье хочу отдыхать.
```

The system should extract:

```text
AVAILABLE WINDOWS
PREFERRED WINDOWS
AVOID WINDOWS
FIXED COMMITMENTS
ENERGY PREFERENCES
DURATION CONSTRAINTS
RECURRING RULES
ONE-OFF EXCEPTIONS
```

## 46.4. Availability Profile

The existing `Schedule Window` entity remains the persisted representation of availability. Version 3.0 adds richer semantics through structured constraints.

Recommended conceptual model:

```text
AvailabilityProfile
├── recurring_windows
├── fixed_commitments
├── preferred_windows
├── avoided_windows
├── energy_periods
├── one_off_exceptions
└── source_metadata
```

Possible source metadata:

```text
MANUAL
NATURAL_LANGUAGE
IMPORTED_CALENDAR
DERIVED_FROM_BEHAVIOR
```

`DERIVED_FROM_BEHAVIOR` is advisory only and should require confirmation before becoming a persistent user preference.

## 46.5. Availability is not the same as preference

The planner must distinguish: 

```text
AVAILABLE
= the user can physically do the activity.

PREFERRED
= the user would rather do it here.

AVOID
= the user does not want the activity here.

FIXED
= something else already occupies this time.
```

A preferred window should not override a fixed commitment. An available window should not be treated as preferred unless the user or system has evidence for that preference.

## 46.6. Proposal UI

The AI response should be compact and editable.

Example:

```text
I understood:

Spring Boot
60 min · 4x/week
Goal → Junior Java Backend

Suggested times:
Mon 14:00–15:00
Tue 14:00–15:00
Wed 12:00–13:00
Sat 11:00–12:00

Why:
These are your longer daytime windows and avoid your known evening commitments.

[ Create ]   [ Edit ]
```

The user must be able to modify individual fields without restarting the creation flow.

## 46.7. No silent scheduling

The AI must never silently:

```text
move an existing habit
change a target
add a recurring schedule
delete a slot
change a goal association
add a reminder
```

without explicit user confirmation.

## 46.8. Planning should be constraint-aware

A schedule proposal should consider, in order:

```text
1. Fixed commitments / hard constraints
2. Existing scheduled work
3. User's explicit avoid windows
4. Required habit frequency
5. Available windows
6. Preferred windows
7. Current capacity / energy
8. Personal historical success patterns
9. Spacing between demanding sessions
```

The exact scoring implementation may be rule-based in MVP. AI may interpret user intent and explain proposals; it must not invent unavailable time slots.

## 46.9. Planning algorithm — MVP

The backend should generate candidate slots from structured data. A candidate is valid only if it satisfies hard constraints.

Conceptual flow:

```text
raw user text
   ↓
AI parser
   ↓
structured availability + habit intent
   ↓
validation
   ↓
candidate time windows
   ↓
constraint filtering
   ↓
rule-based scoring
   ↓
AI explanation / presentation
   ↓
user confirmation
```

The AI parser should not be the source of truth for calendar arithmetic. Dates, overlaps, duration and recurrence validation belong to deterministic application logic.

## 46.10. Example scoring dimensions

A candidate slot may receive normalized scores for:

```text
constraint_fit
preference_fit
energy_fit
historical_success
spacing_quality
context_switch_cost
```

These are planning features, not a user-facing single "AI score". The app should prefer explainable scheduling decisions.

---

# 47. Adaptive personalization over time

## 47.1. Personalization has three stages

### Stage A — User declared

Use what the user explicitly says:

```text
"I prefer studying in the afternoon."
"Don't schedule anything after training."
```

This is the highest-confidence input.

### Stage B — Behavioral evidence

After enough data, derive observations such as:

```text
The user completes 78% of Java sessions scheduled 13:00–16:00.
The user completes 42% of Java sessions scheduled after 20:00.
```

These are descriptive statistics, not psychological judgments.

### Stage C — Confirmed preference

The app asks:

```text
You usually finish Java sessions in the afternoon.
Use afternoon as your preferred window for new Java sessions?

[ Use it ] [ Keep current settings ]
```

Only after confirmation should the preference be persisted as an explicit preference.

## 47.2. Personal baseline

Planning should learn the user's realistic capacity instead of assuming idealized targets.

Example:

```text
Configured target: 90 min
Observed median completed session: 52 min
Observed successful window: 13:00–17:00
```

Possible suggestion:

```text
Your current typical Java session is around 50–55 minutes.
Keep 90m as the normal target or set a 20m minimum and ~60m normal target?
```

Never silently downgrade a user's target.

## 47.3. Habit-level personalization

Different habits may have different preferred windows.

Example:

```text
Java deep work → afternoon
English listening → evening
Algorithms → weekend morning
Training → fixed schedule
```

Do not create a single global "best time" that overrides habit-specific patterns.

---

# 48. Unified quick-create UX

## 48.1. Default Add flow

```text
Today
  ↓
+ Add
  ↓
What do you want to work on?
  ↓
Natural-language input
  ↓
AI proposal
  ↓
Confirm
```

## 48.2. Input examples

```text
"Учить английский 30 минут после учебы."
"LeetCode по 2 задачи по будням."
"По субботам хочу 2 часа работать над проектом."
"Хочу читать перед сном, но не позже 23:00."
```

The parser should support Russian first in the target UX, with language-agnostic domain representation.

## 48.3. Quick edit

Every habit card should expose:

```text
Start
Pause
Complete
Quick edit
More
```

Quick edit may use short natural-language commands or a compact UI.

## 48.4. Advanced settings

The full form remains available behind `Advanced`. It contains all fields necessary for precise control.

The advanced form is a fallback, not the primary experience.

---

# 49. Profile and personalization UX

## 49.1. Profile tab

Profile is a first-class navigation destination.

Recommended structure:

```text
Profile
├── Identity
├── Goals
├── Habits & routines
├── Availability
├── Planning preferences
├── Integrations
└── Privacy & data
```

## 49.2. Account

> Отменено §0.5 (v3.1): аккаунта нет. Действуют только локальные экспорт,
> восстановление и удаление данных. Список ниже сохранён как история.

MVP account capabilities:

```text
Registration
Login
Refresh session
Logout
Change password
Account deletion
Data export
```

Authentication remains separate from productivity domain logic.

## 49.3. Planning preferences

Examples:

```text
Preferred productive periods
Preferred session length
Avoid late-evening work
Minimum-day behavior
Reminder defaults
Feedback tone
```

These settings should be optional.

## 49.4. Personalization transparency

When a recommendation is influenced by observed behavior, show the basis when useful:

```text
Based on your last 20 sessions...
```

Avoid pretending the AI "knows" the user beyond the available data.

---

# 50. AI architecture and contracts

## 50.1. Responsibilities

AI may:

```text
interpret natural-language intent
extract schedules and constraints
propose habit configuration
propose candidate plans
explain recommendations
summarize personal patterns
convert free-form edits into structured change requests
```

AI must not be the authority for:

```text
calendar arithmetic
recurrence correctness
conflict detection
Momentum formula
historical metrics
ownership / permissions
authorization
health-data access
```

## 50.2. Structured parser output

The model should return schema-validated JSON conceptually similar to:

```json
{
  "intent": {
    "title": "Study Spring Boot",
    "measurementType": "TIME",
    "normalTarget": 60,
    "minimumTarget": null,
    "frequency": {
      "type": "TIMES_PER_WEEK",
      "value": 4
    }
  },
  "availability": {
    "available": [],
    "preferred": [],
    "avoid": [],
    "fixed": []
  },
  "constraints": [],
  "suggestedArea": "Spring Boot"
}
```

The backend validates this object before applying any change.

## 50.3. Plan proposal object

Conceptual DTO:

```text
PlanProposal
id
user_id
source_input
parsed_intent
candidate_slots
explanation
expires_at
status
created_at
```

Statuses:

```text
PENDING
ACCEPTED
EDITED
REJECTED
EXPIRED
```

## 50.4. Change proposal object

Natural-language edits should become explicit diffs:

```text
ChangeProposal
- target_entity
- entity_id
- requested_changes
- validation_result
- before_snapshot
- after_snapshot
- user_confirmation
```

This improves auditability and prevents accidental destructive edits.

## 50.5. Prompt context discipline

Do not send the entire user database to the model for every interaction. Provide only the context needed for the request, such as:

```text
current habit
related goal / area
relevant availability
current schedule
recent planning preferences
small relevant behavioral summary
```

Sensitive health data should not be included in AI prompts unless there is an explicit product reason and the user has appropriate consent.

---

# 51. API additions for AI planning

Base path remains `/api/v1`.

Recommended endpoints:

```text
POST   /ai/habit-proposals
POST   /ai/availability-parse
POST   /ai/plan-proposals
POST   /ai/change-proposals
POST   /ai/change-proposals/{id}/confirm
POST   /ai/change-proposals/{id}/reject

GET    /availability
POST   /availability
PATCH  /availability/{id}
DELETE /availability/{id}

GET    /planning/proposals
POST   /planning/proposals/{id}/accept
POST   /planning/proposals/{id}/reject
```

The product may later consolidate these into domain-oriented endpoints; the important rule is that AI-generated changes are represented as proposals before mutation.

---

# 52. Data model additions

Recommended additions:

```text
AvailabilityProfile
AvailabilityRule
FixedCommitment
PlanningPreference
PlanProposal
ChangeProposal
HabitRevision
```

### HabitRevision

Useful for preserving historical configuration and debugging personalization behavior:

```text
id
habit_id
version
changed_fields
previous_values
new_values
source
created_at
```

`source` examples:

```text
USER_UI
USER_NATURAL_LANGUAGE
AI_PROPOSAL_CONFIRMED
SYSTEM_MIGRATION
```

---

# 53. MVP implementation scope for this feature

## 53.1. MVP must include

```text
Account + profile
Editable habits
Natural-language habit creation
Natural-language availability input
Structured AI proposal
Deterministic schedule validation
User confirmation
Natural-language habit edits
Recurring availability windows
Simple preferred / avoid windows

Basic adaptive suggestions only after enough data exists
```

## 53.2. Defer until later

```text
Calendar provider sync
Complex optimization solver
Automatic persistent preference changes
Predictive capacity models
Autonomous rescheduling
Cross-device scheduling negotiation
Advanced ML recommender
```

The MVP should already feel intelligent without pretending to have a fully autonomous planner.

---

# 54. Testing requirements for AI personalization

Testing must cover deterministic and model-assisted paths separately.

## 54.1. Parser tests

Given text such as:

```text
Во вторник после 14 свободен, но после 19 тренировка.
```

verify that the structured output identifies:

```text
AVAILABLE Tuesday 14:00–19:00
AVOID / FIXED after 19:00 depending on provided semantics
```

## 54.2. Conflict tests

A proposed slot overlapping a fixed commitment must be rejected by deterministic backend validation even when an AI suggested it.

## 54.3. Confirmation tests

No proposal may mutate the production schedule before explicit confirmation.

## 54.4. Historical integrity tests

Editing a habit must not mutate old Habit Entries, Work Sessions or historical Momentum snapshots.

## 54.5. Hallucination tests

The AI must never create a time window that is absent from the structured availability context.

## 54.6. Localization tests

Russian natural-language inputs should be supported in MVP. Timezone and local date semantics must be deterministic.

---

# 55. OpenCode / AI coding instructions for personalization

When implementing AI planning, the coding agent must follow this sequence:

```text
READ PRODUCT RULES
↓
READ DOMAIN TYPES / DTO SCHEMAS
↓
IMPLEMENT DETERMINISTIC VALIDATION FIRST
↓
IMPLEMENT AI ADAPTER
↓
VALIDATE AI OUTPUT
↓
IMPLEMENT PROPOSAL UI
↓
TEST CONFIRM / REJECT / EDIT
↓
RUN UNIT + INTEGRATION TESTS
```

Never put provider-specific AI calls directly into domain services. Hide them behind an application port/interface so the model provider can be changed.

Recommended abstraction:

```text
NaturalLanguagePlanningService
        ↓
PlanningModelProvider
        ↓
DeepSeek / another provider
```

The domain layer should consume validated structured objects, not raw model text.

## 55.1. AI coding invariant

The coding agent must not weaken the following rule to simplify implementation:

> **AI proposes; deterministic backend validates; user confirms; only then does the system mutate persisted planning data.**

---

# 56. Updated product loop

The complete intended product loop is now:

```text
USER INTENT
   ↓
NATURAL LANGUAGE
   ↓
AI INTERPRETATION
   ↓
STRUCTURED INTENT
   ↓
USER'S REAL AVAILABILITY
   ↓
CONSTRAINT-AWARE PLAN
   ↓
USER CONFIRMATION
   ↓
ACTION / WORK SESSION
   ↓
RESULT
   ↓
MOMENTUM
   ↓
ANALYTICS
   ↓
PERSONAL PATTERN
   ↓
BETTER PLAN
```

This closes the original product loop: the application does not only record progress; it uses the user's stated goals, real schedule and observed behavior to help construct a realistic next action.

---

# 57. Version 3.0 acceptance criteria

Version 3.0 is considered product-complete for the personalization feature only when all of the following are true:

```text
[ ] User has an account and editable profile
[ ] User can create a habit with minimal input
[ ] User can describe a habit in natural language
[ ] User can describe availability in natural language
[ ] AI produces a structured proposal rather than directly mutating data
[ ] Backend deterministically validates duration, recurrence and conflicts
[ ] User can accept, edit or reject the proposal
[ ] User can edit existing habits using natural language
[ ] Historical activity remains immutable after habit edits
[ ] Preferences are distinguished from hard availability constraints
[ ] Behavioral personalization appears only with sufficient data
[ ] AI never invents metrics, time windows or historical facts
[ ] AI provider can be replaced without rewriting domain logic
[ ] All critical flows have tests
```

# 45. Final AI instruction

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
