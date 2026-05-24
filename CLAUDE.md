# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `./scripts/snapshot.sh` — **run this first.** Tree + package.json summary + env files + nested CLAUDE.md + git status + hooks, in one shot. Skip the usual `ls`/`find`/`cat package.json`/`git log` warmup.
- `npm run dev` — start Next.js dev server (default http://localhost:3000)
- `npm run build` — production build
- `npm start` — run the production build

No test runner, linter, or formatter is configured.

## Environment

`.env.local` is required (see `.env.local.example`). Variables are consumed by the server-side API routes — details in [`app/api/CLAUDE.md`](app/api/CLAUDE.md).

## Architecture

See [`architecture.md`](architecture.md) for the big-picture structure, the client-side CSV pipeline in `app/page.tsx`, and how it couples to the API route. Server-side route specifics live in [`app/api/CLAUDE.md`](app/api/CLAUDE.md).

## KakaoTalk CSV input format

What the app actually receives (confirmed against real `KakaoTalk_Chat_*.csv` exports):

- **Columns**: `Date, User, Message` — header row has a leading **BOM (`﻿`)** that `normalizeRows` strips. `pickColumn` substring-matches Korean and English aliases, so other column names (`작성자`, `메시지`, `sender`, `content`, …) also work.
- **Date format**: `2026.4.30 9:53` (dotted, no zero-padding). Also accepts ISO-ish (`2026-04-30 09:53`). `parseKakaoDate` returns `null` for unparseable values; those rows are kept, just unfilterable by date.
- **Multi-line cells**: System messages and quoted forwards span multiple lines inside a quoted field — `papaparse` handles this; do not split on `\n` yourself.
- **System messages** (filtered out before the model sees them) match these patterns in `app/page.tsx`: `님이 들어왔습니다`, `님이 나갔습니다`, `님을 내보냈습니다`, `방장이 .+님에게`, `채팅방 관리자가`, `운영정책을 위반한`, `타인, 기관 등의 사칭에 유의`. Add to `SYSTEM_MSG_PATTERNS` if a new variant appears.
- **Scale**: real exports are 20k–30k rows / 2–3 MB. The client-side `maxCount` slider caps at 2000; the server enforces `SAFETY_CAP = 2000` regardless.

## Commit convention

`agentic engineering - <topic>` — lowercase, no Conventional Commits prefix, **no `Co-Authored-By` trailer**. Examples from history: `agentic engineering - context engineering (CLAUDE.md)`, `agentic engineering - agentic validation (test + tdd guard hook)`. The initial commit (`init: …`) is the only exception.
