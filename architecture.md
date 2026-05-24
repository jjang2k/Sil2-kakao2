# Architecture

Single-page Next.js 15 App Router app (React 19, Tailwind 3) that turns a KakaoTalk-style CSV export into an AI-generated summary for chat-room admins. There is no database, no auth, and no persistence — everything is per-request.

The app has two halves:

- **Client** — `app/page.tsx` does the CSV ingest, normalization, filtering, and result rendering (see below).
- **Server** — `app/api/analyze/route.ts` does the OpenAI call. Documented separately in [`app/api/CLAUDE.md`](app/api/CLAUDE.md).

The two sides are coupled by the `AnalyzeResult` type in `page.tsx` and the JSON shape returned by the route — keep them in sync.

## `app/page.tsx` — client-side ingest & filter pipeline

1. `Papa.parse` reads the uploaded CSV in the browser with `header: true`.
2. `normalizeRows` resolves the author / text / date columns by **substring-matching** Korean and English header candidates (`pickColumn`). This is how the app stays format-agnostic across different KakaoTalk export variants. BOM (`﻿`) is stripped from header names; the original-key mapping is preserved in `headerMap` so row lookups still work.
3. `parseKakaoDate` accepts KakaoTalk's `YYYY.M.D H:MM` format plus ISO-ish variants; unparseable dates become `null` (and those rows are kept, not dropped).
4. `SYSTEM_MSG_PATTERNS` filters out KakaoTalk system lines (joins/leaves/admin notices) before they reach the model.
5. Two `useMemo`s derive `dateRange` and `filtered` (from-date + `slice(-maxCount)` to keep only the most recent N messages). The filtered list is what gets posted to `/api/analyze`.

## Path alias

`@/*` maps to the repo root (see `tsconfig.json`).
