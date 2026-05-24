# CLAUDE.md (app/api)

This file documents the server-side API routes. Loaded automatically when working inside `app/api/`.

## Environment

`.env.local` is required for any route here to function:

- `OPENAI_API_KEY` — required; `/api/analyze` returns 500 if missing
- `OPENAI_MODEL` — optional, defaults to `gpt-4o-mini`

See `.env.local.example` at the repo root.

## Routes

### `POST /api/analyze` — `app/api/analyze/route.ts`

Turns a filtered chat transcript into a Korean summary + hot topics + admin action items via OpenAI.

- `runtime = "nodejs"` (not edge) — required for the official `openai` SDK.
- Request body: `{ messages: { author: string, text: string }[] }`. Empty array → 400.
- Applies a defensive `SAFETY_CAP = 2000` slice on top of the client-side filter (the client also caps by `maxCount`), then joins messages as `author: text\n` lines.
- Calls OpenAI with `response_format: { type: "json_object" }` and `temperature: 0.4`, using a fixed Korean system prompt that asks for a strict JSON shape.
- Response defaults every field (`summary`, `sentiment`, `hotTopics`, `actionItems`) so the frontend's `AnalyzeResult` type is always satisfied even if the model omits a key.

## Contract with the frontend

The response shape is mirrored by the `AnalyzeResult` type in `app/page.tsx`. If you change the JSON schema in the system prompt, update **both** sides:

1. The `SYSTEM_PROMPT` JSON structure in `route.ts`
2. The default fields in the `NextResponse.json({...})` return
3. The `AnalyzeResult` type and `ResultView` in `app/page.tsx`
