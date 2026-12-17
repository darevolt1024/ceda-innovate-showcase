-- Full privacy notice (version 2026-11-22). Every statement here must match what the system does;
-- when the system changes, change this notice and TERMS_VERSION in src/features/auth/schemas.ts.
update ceda.cms_pages set body_md = $notice$**Version 2026-11-22.** This notice explains what CEDA Innovate collects about you, why, who can see it, how long we keep it, and your rights under Botswana's Data Protection Act. Please read it before you create an account.

**This is a prototype** built for the CEDA Innovation Hackathon, and it holds sample data. Do not enter real personal details, a real Omang number or a real business idea until CEDA announces that the service is live.

## Who is responsible for your data

The Citizen Entrepreneurial Development Agency (CEDA) of Botswana is the data controller for CEDA Innovate. To ask about your data, use the Help page or visit any CEDA branch and ask for CEDA's Data Protection Officer.

## What we collect

### When you create an account

- Your full name, email address, mobile number, Omang number and the district you live in.
- Your password, stored only in scrambled (hashed) form. No one at CEDA can read it.
- That you agreed to the terms of use and this notice, with the version and the time.
- Your email alert choices.

### When you submit an idea

- What you write: the title, summary and your answers, for example the problem, your solution, the team, the sector, the jobs it could create, the young people and women on the team, the effect on the environment and the rough cost.
- Business details: whether it is a business, its stage, the share owned by citizens, the funding needed, whether you lack collateral and whether you are open to equity.
- Documents you upload.
- Every version you submit, and a receipt with the time and a fingerprint of exactly what you sent.
- Messages between you and CEDA about your idea, and any appeal you make.

### If a CEDA branch officer helps you

The officer types your idea in for you. Before they submit it, we email you a consent code to read out to them, and we record when you agreed and if you later withdraw. We also email you a link so you can take over the idea in your own account.

### When you use live chat or the after-hours assistant

Your chat messages and the questions you ask.

### Automatically

- Sign-ins, security events and changes to records go in an audit log that shows who did what and when.
- Our hosting providers keep technical logs, such as your IP address, browser type and the time of each request, to keep the service secure.
- Cookies: only the ones needed to keep you signed in and to finish sign-up. We use no advertising or tracking cookies.

### For CEDA staff accounts

Your department, branch and roles. Scores, decisions and other actions you take are recorded with your name in the audit log.

## Why we use it, and on what basis

- **To run your account and review your idea**, as part of CEDA's public role of supporting citizen enterprise, and because you asked us to.
- **Your Omang number**, to confirm that you are a citizen and eligible for CEDA support, for example before any funding.
- **Your mobile number**, so the Innovation Unit can call you about your idea.
- **Your district and your idea's sector, jobs, youth and women figures**, to produce statistics on who CEDA reaches and what impact ideas have. These are reported only as totals, never next to your name, and any group smaller than 5 is hidden.
- **To keep the service secure**, prevent fraud and abuse, and keep a record of decisions that CEDA can be held to account for.
- **To email you.** Updates about your own idea are part of the service. Emails about new challenges are sent only if you ask for them. Emails never contain the content of your idea.
- **To show your idea on the awards wall**, only if you give separate permission.

We do not sell your data, and we do not use it for advertising.

## Who can see your idea

- You.
- CEDA's Innovation Unit administrators.
- The reviewers assigned to score it. They do not see your name or contact details, and a reviewer with a conflict of interest is taken off your idea.
- Committee members, once you have submitted it.
- For staff ideas, the department that owns the process, once the idea has passed screening.
- A branch officer who submitted it for you, unless you withdraw your consent.

Other entrants and the public never see your idea. Public pages show totals only.

Your Omang number is stored separately from the rest of your profile. In the portal only you can see it. Reviewers and committee members never see it.

## AI helpers

Some optional features use AI from Anthropic: a writing coach that comments on your draft, a summary that helps reviewers read an idea, and the after-hours assistant in live chat.

- Before any text is sent to the AI, we remove names, email addresses, phone numbers and Omang numbers.
- The AI never makes a decision. People score every idea, and the committee decides.
- The writing coach runs only when you ask for it. You can refuse the reviewer summary for each idea with the setting "Allow a neutral AI summary for evaluators" in the idea form. Saying no does not affect your idea.
- Anthropic's commercial terms do not allow it to use this data to train its models.

## Service providers and where your data is stored

We use these providers to run the service. They act only on CEDA's instructions.

- **Supabase**: the database, file storage, sign-in and chat, stored in Ireland (EU).
- **Vercel**: web hosting, running in Dublin, Ireland. Pages may pass through Vercel's network in other countries on the way to you.
- **Resend**: sends our emails, and may handle your email address outside Botswana, including in the United States.
- **Anthropic**: the AI features, in the United States. Text is sent only after personal details are removed.

Sending data outside Botswana is a cross-border transfer under the Data Protection Act. We protect it with contracts, encryption while it travels and while it is stored, and strict access controls. Before the production service launches, CEDA will host data in Botswana or use safeguards approved by the Information and Data Protection Commission.

We do not send your data to partners such as LEA. If your next step is a referral, you download a summary yourself and decide whether to share it.

## How long we keep your data

- Your account is kept for as long as it is open.
- If you ask us to delete your account, we answer within 30 days.
- In the production service, ideas declined more than 24 months ago will be anonymised unless a review or appeal is open, and chat transcripts will be deleted after 12 months. This prototype does not run these deletions automatically yet.
- Some records cannot simply be deleted: receipts, submitted versions, decisions and the audit log. They prove what was submitted and what was decided. When we delete an account, we remove or anonymise the personal details and keep these records only where the law requires.

## Your rights

- **See your data**: use "Download my data" on your Account page.
- **Correct it**: change your details on your Account page.
- **Delete it**: use "Delete my account" on your Account page.
- **Withdraw consent** at any time, for email alerts, AI features, the awards wall or a branch submission. This does not affect what was done before you withdrew.
- **Object or ask a question**: use the Help page.
- **Complain** to the Information and Data Protection Commission of Botswana if you are unhappy with how we handle your data.

## How we keep your data safe

- Your data is encrypted while it travels and while it is stored.
- Database rules decide who can see each record, so each person sees only what their role allows.
- Staff must use two-step sign-in.
- Every important action is recorded in the audit log.
- Uploaded files are checked before anyone else can open them.

If a data breach is likely to affect you, we will tell you and the Information and Data Protection Commission, as the law requires.

## Children

CEDA Innovate is for people aged 18 and over. If you are under 18, a parent or guardian must apply with you.

## Changes to this notice

When we change this notice, we update the version and date at the top. If a change affects how we use your data, we will tell you by email or when you next sign in.$notice$
where slug = 'privacy';
