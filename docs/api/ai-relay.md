# Optional stateless AI relay contract

PPS works without this relay. Manual planning and every persisted product
operation remain device-local. The relay is only a replaceable transport for
natural-language interpretation; choosing and deploying a provider is a
separate product decision.

## Mobile configuration

The Expo client reads `EXPO_PUBLIC_AI_RELAY_URL`. This value is a public base
URL, never a provider secret. Production URLs must use HTTPS; plain HTTP is
accepted only for loopback development hosts (`localhost`, `127.0.0.1`,
`[::1]`). When the variable is absent, AI actions return an optional-feature
unavailable state and manual flows continue to work.

## Request

```http
POST {baseUrl}/v1/structured-json
Content-Type: application/json
Accept: application/json
```

```json
{
  "system": "schema and safety instructions",
  "input": "minimal request-specific context"
}
```

The mobile adapter has a 30-second timeout. It sends only the text and minimal
records needed for the current proposal. It does not send the local database,
workspace identifier, history, credentials or provider keys.

## Successful response

```json
{
  "json": "{\"structured\":\"model result\"}"
}
```

`json` may also be a JSON object. The client serializes it and then validates
the result with the flow-specific deterministic validator. A successful relay
response never mutates local data by itself.

## Failure behavior

- Non-2xx, timeout and network failures become `AiUnavailableError`.
- A missing or malformed structured body becomes `InvalidAiProposalError`.
- Manual planning remains available in either case.
- The relay must not expose provider responses that bypass local validation.

## Relay requirements

Any implementation must provide transport security, request-size validation,
abuse/rate protection and server-side provider-secret storage. It must be
stateless with respect to PPS product data: no account service, product
database, prompt history or retained personal context. Operational logs must
exclude request bodies and generated content.

The invariant is unchanged:

```text
AI proposes → local deterministic code validates → user confirms → local data changes
```
