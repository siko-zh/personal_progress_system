---
name: analytics
description: Правила аналитики Personal Progress System — Momentum, weekly report, best day/hour, baseline, X→Y паттерны. Используй при работе над docs/analytics/, progress- и analytics-модулями, формулами, корреляциями и статистической безопасностью. Триггеры — momentum, streak, correlation, pattern, baseline, rolling average.
---

# Analytics

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 5, 6, 8, 10, 11, 21, 37, 38.

## Жёсткие правила

1. **No ML в MVP.** Сначала накопить надёжные данные; статистических правил достаточно.
2. **Подавлять малые выборки.**
   ```text
   minimum observations: >= 10
   strong pattern:       >= 20
   ```
   Паттерн не показывается, если не проходит пороги по размеру выборки и
   практическому effect size — даже если корреляция математически есть.
3. **Correlation != causation.** Формулировки только «в твоих данных наблюдается
   связь…». Никогда «X вызывает Y».
4. **Не фабриковать confidence.** Никаких выдуманных confidence intervals и
   significance values.
5. **Хранить версии метрик.** Например `momentum_algorithm_version` — чтобы
   понимать, по какой версии считались старые snapshots.
6. **Snapshot производный.** Source of truth — исходные события
   (work sessions, habit entries, tasks и т.д.).

## Momentum

Формула определяется **только** в `docs/analytics/momentum-spec.md` и не
изобретается в коде. Документ обязан содержать:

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

Модель MVP (spec §5.2): WorkScore 0..50, GoalScore 0..25, ConsistencyScore 0..15,
RecoveryScore 0..10 → Daily Momentum 0..100. Веса — в конфигурации backend.

Trend: 7-day / 14-day / 30-day rolling average. Отдельный плохой день не
означает проблему.

## Weekly report (spec §10)

Обязательные блоки: overview, where time went, best day, best time, real results,
patterns (только качественные), recommendation (максимум 1–3 действия).

## Формат ответа аналитики (spec §38)

Всегда включать: source data, calculation, sample size, period, comparison baseline.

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

## Персонализация (spec v3.0 §47)

```text
Stage A — User declared     → используется как есть (высшая уверенность)
Stage B — Behavioral evidence → описательная статистика, не психология
Stage C — Confirmed preference → персистится только после подтверждения
```

Правила:

- поведенческие выводы не становятся persistent preference автоматически;
- `DERIVED_FROM_BEHAVIOR` — advisory-only;
- target никогда не понижается молча — только предложение с выбором;
- habit-specific patterns важнее единого глобального «лучшего времени» (§47.3).

## Recovery (spec §7)

Активация rule-based, пороги конфигурируемые. Recovery не компенсирует всю
пропущенную работу — только маленький следующий шаг. Не подавать как наказание.

## Дневные границы

Все дневные агрегаты считаются в таймзоне пользователя, не сервера (spec §39).
