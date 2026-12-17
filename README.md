# CEDA Innovate

> **Public showcase copy.** This is DashPoint Analytics' entry for the CEDA Innovation Hackathon (Botswana, November 2026).
> It is not affiliated with or endorsed by CEDA; the CEDA name and logo appear only because the brief asked for them.
> Built in about 3 days by Wesley Jorgensen with Claude Code and coding agents, plus one contracted developer.
> Live demo: https://ceda-innovate.vercel.app (sample data only).
>
> Where to look first:
> - `supabase/migrations/` : every access rule lives in Postgres (row-level security, MFA level checks, append-only audit, stage machine).
> - `src/features/evaluation/` : the AI Evaluator Brief. The model may only quote the applicant; any quote not found verbatim in the idea is dropped and counted (`quotes_dropped`). The AI never writes scores or decisions.
> - `scripts/seed-demo.ts` : demo data is created through the real database functions, not raw inserts.

Innovation management portal for CEDA's Innovation Unit, built for the CEDA Innovation Hackathon (November 2026).
Citizens and staff submit ideas; evaluators score them blind; a committee decides; approved ideas move to a pilot,
implementation or a CEDA product, and are recognised on an awards wall. All data in the demo is sample data.

- **App:** Next.js 16, React 19, TypeScript, hosted on Vercel (functions in Dublin, `dub1`)
- **Database, sign-in, files, realtime:** Supabase (Postgres) in Ireland, `eu-west-1`. Every rule (who may see or change
  what, and which stage moves are allowed) is enforced in the database with row-level security and SQL functions.
- **Email:** Resend. **AI:** Anthropic Claude (optional; every AI feature has an off switch and the workflow runs without it)

**Live site:** https://ceda-innovate.vercel.app (sample data only). The user manual and the installation guide are
submitted as PDFs alongside this code.

## Platforms (installation for users)

CEDA Innovate is a web application, so there is no separate installer or executable per platform: one build serves
every device. Open the live site in a current browser.

| Platform | Browsers | Notes |
|---|---|---|
| Windows 10/11, macOS, Linux | Chrome, Edge, Firefox, Safari (macOS) | Nothing to install |
| Android | Chrome, Samsung Internet, Firefox | Optional: browser menu → Add to Home screen |
| iPhone / iPad | Safari, Chrome | Optional: Share → Add to Home Screen |

Pages adapt from 375 px phones to desktop and work with a keyboard and screen readers.

## Tools to be used

| Tool | Version | For |
|---|---|---|
| Git | any recent | getting the code |
| Node.js + npm | Node 20 or later | installing packages, running and building |
| Supabase CLI | via `npx supabase` (dev dependency) | database migrations, local database |
| Docker Desktop | current | only for a local database |
| Browser | Chrome, Edge, Firefox or Safari | using and testing |

Accounts: Supabase (required, or local Docker), Vercel (to host online), Resend (email, optional),
Anthropic (AI, optional).

## Hosting: demo now, AWS in production

The live demo runs on Vercel (Dublin, `dub1`) and Supabase (Ireland, `eu-west-1`) with sample data, **only to keep
competition costs down**. The final product runs on **Amazon Web Services in the Africa (Cape Town) region,
`af-south-1`**, the closest cloud region to Botswana:

| Layer | Demo (now) | Production on AWS `af-south-1` |
|---|---|---|
| Entry and protection | Vercel edge | CloudFront + AWS WAF, certificates from ACM |
| Web application | Vercel | Next.js container on ECS Fargate, 2+ tasks in two Availability Zones behind an ALB, auto scaling |
| Sign-in, data API, live chat | Supabase (hosted) | The same open-source services (Auth, PostgREST, Realtime, Storage API) as containers on ECS Fargate, so code and RLS rules move unchanged |
| Database | Supabase Postgres | Amazon RDS for PostgreSQL, Multi-AZ, KMS-encrypted, point-in-time recovery |
| Files | Supabase Storage | Amazon S3 (private, encrypted, versioned); quarantine bucket scanned by ClamAV |
| Email | Resend | Amazon SES with SPF, DKIM, DMARC on CEDA's domain |
| AI | Anthropic API | Claude through Amazon Bedrock; personal details removed first; per-feature off switch |
| Secrets, monitoring, backups | env vars, daily health check | Secrets Manager + KMS; CloudWatch, CloudTrail, GuardDuty; AWS Backup |
| Address | ceda-innovate.vercel.app | a CEDA address, e.g. innovate.ceda.co.bw |

Move: build the environment as code (AWS CDK) → apply `supabase/migrations/` to RDS → deploy containers → test →
point the CEDA address at CloudFront. Cape Town is outside Botswana, so the transfer follows the Data Protection Act's
cross-border rules (CEDA controller, DashPoint processor).

## Install (run from source)

### What you need

- Node.js 20 or later and npm
- A Supabase project (Pro plan for production: the free plan pauses when idle), or Docker Desktop for a local Supabase
- Optional: a Resend account (email) and an Anthropic API key (AI features)

### 1. Get the code and dependencies

```bash
git clone https://github.com/darevolt1024/ceda-innovate.git
cd ceda-innovate
npm install
```

### 2. Environment variables

Create `.env.local` (git ignores it; never commit it). On Vercel, set the same names under Project → Settings → Environment Variables.

| Name | Needed for | Where to find it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | everything | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | everything | same page, publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | email worker, upload checks, seed | same page, secret key. Server only; bypasses all access rules |
| `APP_URL` | links in emails, status page | the site's own address, e.g. `https://ceda-innovate.vercel.app` |
| `CRON_SECRET` | the daily job | any long random string; Vercel Cron sends it automatically |
| `RESEND_API_KEY`, `EMAIL_FROM` | sending email | Resend dashboard. Without them, emails are marked "skipped" |
| `ANTHROPIC_API_KEY` | AI brief, coach, after-hours assistant | Anthropic console. Set a spending cap on the key |
| `DATABASE_URL`, `SEED_PASSWORD` | `npm run seed` only | Supabase → Connect (session pooler); the password for every demo account |

### 3. Database

**Hosted Supabase:**

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --dry-run   # check the migration order first
npx supabase db push
```

Then set the auth options in the Supabase dashboard (see the checklist below), and point Supabase Auth's SMTP
at Resend so sign-up and code emails are not capped at a few an hour.

**Local Supabase (needs Docker):** `npx supabase start` applies `supabase/migrations/` and prints the local URL and keys
for `.env.local`.

### 4. Demo data (optional)

```bash
npm run seed
```

Creates 17 sample people and 14 sample ideas by driving each idea through the real workflow functions, so a clean
run is also an end-to-end check of the workflow and its permission rules. **Run it only on a test or demo project:
it adds sample data to whatever database `.env.local` points at.**

### 5. Run

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # TypeScript
npm run lint
npm run build && npm start   # production build
```

### 6. Deploy (Vercel)

Import the repo in Vercel, add the environment variables above, and deploy. `vercel.json` pins functions to `dub1`
(next to the database) and schedules the daily job:

- `/api/cron/email` (06:00 UTC): withdraws ideas with no reply to a feedback question after 30 days, then sends any
  email still queued. Emails are normally sent straight after the action that creates them; this is the backstop.
- `/api/health` (05:00 UTC): a health check that also keeps the database awake.

**Apply new migrations before deploying code that needs them.**

## Where things are

| Path | What |
|---|---|
| `supabase/migrations/` | Schema, access rules (RLS), the stage machine (`transition_idea`, `submit_idea`, `record_decision`), audit triggers, reference data |
| `src/app/(public)` | Public pages: challenges, dashboard, awards, FAQs, regulators, support, status, receipt check |
| `src/app/auth` | Register, sign in (password or email code), two-step sign-in, password reset |
| `src/app/portal` | Innovator area: my ideas, the submission form, timeline, receipts, notifications, account |
| `src/app/staff` | Evaluation, committee, pipeline, pilots, reports and CSV export, audit trail, chat console, admin settings |
| `src/app/branch` | Branch officers capturing ideas for walk-in citizens |
| `src/features/` | Screens and server actions, grouped by feature |
| `src/lib/` | Supabase clients, session and roles, email outbox, health check |
| `scripts/seed-demo.ts` | Demo data |
| `docs/` | Build spec, judges' guide, review guide |

## Auth settings checklist (local and hosted)

`supabase/config.toml` is only read when the local stack starts, and hosted Supabase ignores it for auth settings.

Local, after editing `config.toml` (keeps all data; never add `--no-backup`):

1. `npx supabase stop && npx supabase start`
2. `docker inspect supabase_auth_ceda-innovate.nosync --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E "MFA_TOTP|ANONYMOUS|AUTOCONFIRM|SITE_URL|PASSWORD_MIN"` should show TOTP enroll/verify `true`, anonymous users `true`, mailer autoconfirm `false`, password min `10`.
3. Enrol TOTP as naledi@staff.example and reach `/staff`; start a chat from a private window.

Hosted project (dashboard, or `npx supabase config push`):

- Turn on TOTP MFA (enroll and verify), anonymous sign-ins and email confirmations; set minimum password length to 10.
- Set Site URL and the redirect URLs to the production domain, not localhost.
- Set `APP_URL` in Vercel to the production domain (the status page uses it).
- Run `npx supabase migration list` and `npx supabase db push --dry-run` to check migration order before the first push.

## Before real users

The public "sample records" note shows while any department is flagged `is_sample`. New departments and branches are flagged by default, and no admin screen changes the flag, so clear it by hand:

1. Delete the demo ideas and accounts loaded by `scripts/seed-demo.ts`.
2. Replace the placeholder branches with CEDA's real list.
3. Run `update ceda.departments set is_sample = false; update ceda.branches set is_sample = false;`
