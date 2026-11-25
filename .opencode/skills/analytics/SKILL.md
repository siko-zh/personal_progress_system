---
name: analytics
description: Правила аналитики Personal Progress System — Momentum, стрик по треку, недельный отчёт, best day/hour, baseline, X→Y паттерны.
---

# Analytics

Спецификация: `docs/product/personal-progress-system-spec.md` (§5, §6, §8, §10, §11), `docs/analytics/momentum-spec.md`.

## Жёсткие правила

1. **No ML.** Только детерминированные статистические правила поверх локальных данных.
2. **Подавлять малые выборки:**
   ```text
   minimum observations: >= 10
   strong pattern:       >= 20
   minimum effect size:  >= 15%
   ```
3. **Correlation ≠ causation.** Только «наблюдается связь…», никогда «X вызывает Y».
4. **Не фабриковать confidence.** Никаких выдуманных p-value и доверительных интервалов.
5. **Детерминированный пересчёт из сырых данных.** В local-first нет таблицы snapshots:
   Momentum, тренды, стрик по треку и аналитика считаются напрямую из сырых сессий,
   отметок привычек и задач в `apps/mobile/src/local-data/progress/`.

## Momentum

Формула определяется **только** в `docs/analytics/momentum-spec.md` (v1.1):
- `WorkScore` 0..50 (кап 240 мин/день)
- `GoalScore` 0..25 (охват активных треков за 7 календарных дней, только в активный день)
- `ConsistencyScore` 0..15 (активные дни за 7 дней)
- `RecoveryScore` 0..10 (только в активный день, −2 за пропущенный день)
- `Daily Momentum` 0..100 + скользящие тренды 7 / 14 / 30 дней.

Активность трека едина для Momentum, Статистики и стрика по треку (решение 2026-11-25):
сессии, завершённые задачи и отметки привычек трека (`DONE` / `MINIMUM`).

## Recovery и дневные границы

- Активация rule-based; Recovery не компенсирует пропуски и не подаётся как наказание.
- Все дневные и недельные границы считаются в `workspace.timezone` (`src/local-data/time.ts`),
  не в таймзоне устройства или UTC.
