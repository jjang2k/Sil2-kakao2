# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start Next.js dev server (default http://localhost:3000)
- `npm run build` — production build
- `npm start` — run the production build

No test runner, linter, or formatter is configured.

## Environment

`.env.local` is required (see `.env.local.example`). Variables are consumed by the server-side API routes — details in [`app/api/CLAUDE.md`](app/api/CLAUDE.md).

## Architecture

See [`architecture.md`](architecture.md) for the big-picture structure, the client-side CSV pipeline in `app/page.tsx`, and how it couples to the API route. Server-side route specifics live in [`app/api/CLAUDE.md`](app/api/CLAUDE.md).
