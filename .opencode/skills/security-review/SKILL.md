---
name: security-review
description: Чеклист security-ревью Personal Progress System. Используй при работе с auth, JWT, паролями, правами доступа, health-данными, rate limiting, CORS и секретами. Триггеры — security, безопасность, JWT, ownership, secret, authorization.
---

# Security Review

Спецификация: `docs/product/personal-progress-system-spec.md`, разделы 18, 24.5, 28, 40, 42.

## Чеклист

```text
[ ] JWT access token + refresh strategy корректны
[ ] пароли хэшируются (никогда не хранятся в открытом виде)
[ ] authorization на каждом ресурсе
[ ] user ownership проверен (чужой ресурс недоступен даже по известному ID)
[ ] входные данные валидируются (Bean Validation)
[ ] rate limiting на auth-эндпоинтах
[ ] CORS настроен осознанно, без wildcard в production
[ ] секреты только в env vars / secret storage, не в коде и не в git
[ ] секреты не логируются (пароли, JWT, health payloads)
[ ] health-данные — least-privilege доступ
[ ] ошибки не раскрывают внутренние детали (stack traces, SQL)
```

## Требования из спецификации

- Каждый ресурс проверяет владельца: `GET /api/v1/tasks/{id}` не возвращает
  чужую задачу (spec §18).
- Health data требует особенно аккуратного access control (spec §18, §40).
- Никогда не выводить секреты в логи. Никогда не коммитить секреты (spec §28).
- Observability: не логировать passwords, JWTs, health payloads (spec §42).
- Raw external payloads — access controlled, короткий retention, hash для дедупликации.

## Действия агента

- Деструктивные операции с production БД и force push — только с явного разрешения
  пользователя (spec §28).
- При обнаружении уязвимости — сообщить пользователю, не исправлять молча
  архитектурно значимым способом.
