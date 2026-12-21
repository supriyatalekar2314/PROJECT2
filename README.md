# BriefReady

> **Clarity Before Code. No Quote, No Claim.**

BriefReady is a privacy-first, evidence-locked AI SaaS application that turns messy client messages into verified, quote-ready project briefs.

Every confirmed field **must** link to an exact verbatim quotation and UTF-16 character offsets (`source.slice(start, end) === quote`). Anything uncertain is flagged as **Vague**; anything missing stays strictly **To be confirmed**.

---

## Key Features

- **Premium Responsive Interface** — Editorial Next.js App Router, React 19, TypeScript, Tailwind CSS v4.
- **Six-Step Workflow** — `Paste → Analyse → Verify → Review → Edit → Ask`.
- **Deterministic Evidence Lock** — Verifies every rule-extracted or AI-proposed claim verbatim against exact character positions. Unverified claims are rejected automatically.
- **Vague & Missing Detection** — Highlights slippery language (`ASAP`, `modern`, `simple`, `next week`, `clean`, `affordable`, etc.) with exact offsets.
- **Six Project-Type Readiness Checklists & Score (0–100)** — Website, E-commerce, Web App / SaaS, Mobile App, API & Integration, and Branding / Design System.
- **Client Reply Loop + Change Log + Undo** — Append follow-up client replies (`REPLY-1`, `REPLY-2`, …), preserve prior `SRC-0` citations, track every upgrade in an itemized Change Log, and roll back with one-click Undo.
- **Editable Briefs** — Inline field edits labelled `User Edited` to keep source-quoted facts distinct from manual notes.
- **Maximum 7 Prioritised Questions** — Ranked (`CRITICAL` → `HIGH` → `MEDIUM`), toggleable, reorderable, editable, and copyable as a client-ready email.
- **Exports** — Clipboard copy, Markdown (`.md`) download with citations/offsets, real PDF (`.pdf`) generation via `jsPDF`, and print stylesheet.
- **Security & Privacy First** — No-account MVP using browser `localStorage`, reversible PII/secret input masking (`[EMAIL_1]`, `[PHONE_1]`, `[API_KEY_1]`, `[URL_TOKEN_1]`, `[CARD_1]`, `[SSN_1]`), prompt-injection scanner + XML delimiter framing, Zod validation, and per-IP sliding-window rate limiting (`429` + `Retry-After`).
- **Rule-Only Fallback** — Works 100% deterministically with zero API keys configured, and seamlessly upgrades to structured AI (Vercel AI Gateway, OpenAI, or Anthropic) when configured server-side.
- **Vercel Custom Metrics** — Emits low-cardinality `metric()` signals (`briefready.analyse`, `briefready.analyse.duration_ms`, `briefready.reply`, `briefready.reply.duration_ms`) via `@vercel/functions`.

---

## Local Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables (Optional)

Copy `.env.example` to `.env.local` if you want server-side structured AI extraction:

- **Vercel AI Gateway (Recommended):** `AI_GATEWAY_API_KEY`, `AI_MODEL` (default: `openai/gpt-4o-mini`)
- **OpenAI / Compatible:** `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`
- **Anthropic:** `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`
- **Rate Limiting:** `RATE_LIMIT_MAX_REQUESTS` (default: `30`), `RATE_LIMIT_WINDOW_MS` (default: `60000`)

Without any AI key, BriefReady runs automatically in deterministic **rule-only fallback** mode.

---

## Testing & Verification

```bash
npm run typecheck    # TypeScript check
npm test             # Vitest unit tests
npm run build        # Production Next.js build
npx playwright install chromium
npm run test:e2e     # Playwright end-to-end tests
```

---

## Vercel Deployment

1. Push `briefready/` to a Git repository (or deploy directly from the folder).
2. Run `npx vercel` for a preview deployment or `npx vercel --prod` for production.
3. Optional: add `AI_GATEWAY_API_KEY` (or `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`) in **Project Settings → Environment Variables**.
4. Query emitted custom metrics in production with `vercel metrics schema briefready.analyse`.
