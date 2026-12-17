# Build brief for every builder (read fully before writing code)

Repo: this folder. Product spec: `docs/build-spec-v2.md` (read sections 1, 2, 5, 6, 9 and the part relevant to you). Design reference: `docs/prototype.html` (a single-file clickable prototype; port its layout, copy and states into React; do not copy its JS).
Deadline is Mon 23 Nov 2026. Judges score the live build, mark down generic AI-looking UI and anything the team cannot explain. Write plain, readable code a junior could explain. No clever abstractions.

## Stack facts (verified)
- **Next.js 16.4 App Router, React 19.3, TypeScript, Tailwind v4.** This Next.js has breaking changes vs your training data. Before writing a page, route handler, server action or using `params`/`searchParams`/`cookies()`, read the matching guide in `node_modules/next/dist/docs/01-app/` (e.g. `03-api-reference/03-file-conventions/page.md`, `route.md`, `02-guides/forms.md`). `params` and `searchParams` are Promises. `middleware` is now `src/proxy.ts` (already written).
- **Supabase** local stack is running (API `http://127.0.0.1:54321`, DB `postgresql://postgres:postgres@127.0.0.1:54322/postgres`, Mailpit for emails at `http://127.0.0.1:54324`). Env is in `.env.local`. Generated types: `src/lib/db/types.ts`.
- Installed and allowed packages: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `@anthropic-ai/sdk`, `resend`, `server-only`. **Do not run `npm install`** (other builders run in parallel). If you truly need a package, say so in your report instead.
- Dev server is already running at `http://localhost:3000` (hot reload). Do not start another one. Verify with `npx tsc --noEmit` and `curl`, or by signing in with supabase-js in a small script under `scripts/tmp/` (delete it after).

## The database already holds the rules. Use it, do not re-implement it.
Read the migrations in `supabase/migrations/` before writing data code. Key points:
- Every table has RLS. **Always query as the user** with `createClient()` from `@/lib/supabase/server` (server) or `@/lib/supabase/client` (browser). `createAdminClient()` (service role) is ONLY for system jobs (email outbox, upload scanning, health) and must never take user-controlled filters without first proving access with the user's client.
- Stage changes only through RPCs: `submit_idea`, `transition_idea`, `withdraw_idea`, `assign_evaluator`, `declare_coi`, `submit_scores`, `record_decision`, `recommend_pathway`, `confirm_pathway`, `my_pathway`, `mark_handed_off`, `start_pilot`, `request_appeal`, `decide_appeal`, `start_assisted_consent`, `verify_assisted_consent`, `issue_claim_token`, `claim_assisted_idea`, `similar_ideas_for_submitter`, `similar_ideas_for_staff`, `idea_scorecard`, `verify_receipt`, `public_stats`, `awards_wall`, `chat_status`, `queue_position`, `accept_conversation`, `agent_heartbeat`, `log_event`, `my_roles`. Call them with `supabase.rpc(name, args)`. Show their error messages to the user (they are written for users).
- Session helpers in `src/lib/auth.ts`: `getSession()`, `requireUser(next)`, `requireRole(roles, next)`, `hasRole()`. Staff pages call `requireRole([...], "/staff/...")` at the top.
- Seeded sample people (password in `.env.local` as `SEED_PASSWORD`): citizens neo@ / lesego@ / ditiro@ / kitso@ `citizen.example`; staff kabelo@ boitumelo@ (staff innovators), tumelo@ (branch officer), masego@ onalenne@ (process owners), kagiso@ refilwe@ thato@ (evaluators), mpho@ gaone@ (committee), lorato@ kefilwe@ (chat agents), naledi@ (admin + chat agent), all `staff.example`. Staff roles need MFA (aal2) when `app_settings.require_staff_mfa` is true. For local testing you may sign in as a staff user after setting it to false with psql, but **set it back to true** when done.
- **Do not reset the database** (`supabase db reset`) or re-run the seed: other builders are using it. If you need a schema change, add a new migration file `supabase/migrations/2026112100XX_<area>.sql` (use your assigned number), keep it additive and idempotent, apply it with `psql "$DATABASE_URL" -f <file>`, run `npm run db:types` and mention it in your report.

## Folder ownership (only edit your own area)
Pages under your route folder; components under `src/features/<area>/`; route handlers under your `src/app/api/<area>/`. Shared, already written: `src/app/layout.tsx`, `src/components/layout/*`, `src/components/ui/stage-chip.tsx`, `src/lib/{auth,format}.ts`, `src/lib/supabase/*`, `src/app/globals.css`, `src/theme/brand.css`. Do not edit shared files except where your task says so. If you need a shared helper, put it in your feature folder.

## Design rules (spec section 9, enforced by reviewers)
- Use the semantic Tailwind tokens (`bg-surface`, `bg-raised`, `text-muted`, `border-border`, `text-primary`, `bg-primary`, `text-positive`, ...) and the component classes in `globals.css`: `.btn .btn-primary .btn-secondary .btn-ghost .btn-sm .card .input .field-label .field-help .field-error .chip(-pos|-warn|-neg|-info|-accent) .notice(-info|-neg|-pos) .table .mono .container-page .brand-band`. Never hard-code hex colours.
- Poppins headings (automatic on h1-h4), Public Sans body, reference numbers and hashes in `.mono`.
- No gradients (except `.brand-band`), no emoji, no eyebrow labels above headings, no icon-in-tinted-circle cards, no glass, no "AI-powered" badges, no invented trends or sparklines, no lorem ipsum.
- Plain, warm, second-person copy, sentence case: "Your next step", "We've received your idea". Error messages say what happened and what to do.
- Every form field has a visible label; errors are announced (`aria-live` / `aria-invalid`); visible focus; tap targets at least 44px; works at 375px with no horizontal scroll; light and dark theme (tokens handle it).
- Empty states: one sentence and one action. Loading states exist. Times in Gaborone time via `src/lib/format.ts`.
- Never present sample figures as real CEDA figures. Never say online.ceda.co.bw is "connected" (it is "integration-ready"). A pathway is a "next step", never a funding approval.

## AI rules (if your area uses AI)
Models: `claude-sonnet-5-5` (brief, coach), `claude-haiku-5-5` (assistant). `ANTHROPIC_API_KEY` may be empty locally: every AI feature must degrade to "AI assistant unavailable, you can continue" and the workflow must still work. Check `ai_feature_flags` on the server before calling. Redact names, emails, +267 phone numbers and Omang numbers before sending. Put idea text inside `<submission>` tags, give the model no tools, force JSON output and validate with zod. Log every call to `ai_usage_log` (hashes, token counts, latency, redaction count, outcome; never the prompt). AI never writes scores, stages, decisions or pathways.

## Report back
When done: list the routes you built, files you added, any migration, anything you could not finish, and how you verified it (typecheck output, curl/script results). Be honest about what is untested.
