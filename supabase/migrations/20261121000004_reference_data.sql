-- CEDA Innovate: reference and configuration data (admin-editable afterwards).
-- CEDA facts come only from ceda.co.bw, checked 21 Nov 2026. Anything else is marked "confirm with CEDA".

insert into ceda.app_settings(key, value) values
  ('require_staff_mfa', 'true'),
  ('chat_always_open', 'false'),
  ('theme', '{"brand":"#C2410C","font":"Poppins"}');

insert into ceda.roles(key, label, is_staff_role, description) values
  ('innovator', 'Innovator', false, 'Submits and tracks ideas'),
  ('evaluator', 'Evaluator', true, 'Scores assigned ideas on CEDA''s six criteria'),
  ('committee', 'Committee member', true, 'Adjudicates, confirms pathways, hears reviews'),
  ('admin', 'Innovation Unit admin', true, 'Configures the portal and runs screening'),
  ('chat_agent', 'Chat consultant', true, 'Answers live chat'),
  ('branch_officer', 'Branch officer', true, 'Submits ideas for walk-in citizens with consent'),
  ('process_owner', 'Process owner', true, 'Pilots staff ideas for their department');

insert into ceda.tracks(key, label, tagline, measures) values
  ('citizen', 'Grow Botswana', 'For citizens with an idea, a start-up or a business', '["Jobs created","Citizen ownership","Youth reached","Women reached"]'),
  ('staff', 'Improve CEDA', 'For CEDA staff with a better way of working', '["Hours saved per month","Pula saved per year","Turnaround days"]');

insert into ceda.stages(key, label, public_label, position, is_terminal) values
  ('draft', 'Draft', 'Draft', 1, false),
  ('submitted', 'Submitted', 'Submission', 2, false),
  ('screening', 'Screening', 'Review', 3, false),
  ('evaluation', 'Evaluation', 'Review', 4, false),
  ('adjudication', 'Committee', 'Review', 5, false),
  ('feedback', 'Action needed', 'Feedback', 6, false),
  ('approved', 'Approved: next step', 'Approval', 7, false),
  ('piloting', 'Piloting / in progress', 'Approval', 8, false),
  ('implemented', 'Implemented', 'Approval', 9, false),
  ('awarded', 'Awarded', 'Award', 10, true),
  ('declined', 'Declined', 'Closed', 11, true),
  ('under_review', 'Decision under review', 'Review', 12, false),
  ('withdrawn', 'Withdrawn', 'Closed', 13, true);

-- Who may make each simple move (submit, decide, appeal and withdraw have their own functions).
insert into ceda.stage_transitions(track_key, from_stage, to_stage, actor) values
  (null, 'submitted', 'screening', 'admin'),
  (null, 'screening', 'evaluation', 'admin'),
  (null, 'evaluation', 'adjudication', 'admin'),
  ('citizen', 'approved', 'piloting', 'admin'),
  ('staff', 'approved', 'piloting', 'process_owner'),
  (null, 'piloting', 'implemented', 'admin'),
  (null, 'implemented', 'awarded', 'admin'),
  (null, 'piloting', 'awarded', 'admin');

-- CEDA's six evaluation criteria (from the briefing). Weights are editable.
insert into ceda.criteria(key, label, description, weight, position) values
  ('alignment', 'Strategic alignment', 'Fit with CEDA''s mission and Vision 2036', 20, 1),
  ('originality', 'Innovation and originality', 'How new the idea is, here and for Botswana', 15, 2),
  ('impact', 'Impact potential', 'Jobs, youth and women empowerment, environmental sustainability', 20, 3),
  ('feasibility', 'Feasibility and viability', 'Can it be done, and does it make financial sense', 15, 4),
  ('scalability', 'Scalability and sustainability', 'Can it grow and keep going without constant support', 15, 5),
  ('capacity', 'Implementation capacity', 'The team and governance to deliver it', 15, 6);

insert into ceda.ceda_products(key, name, description, size_band_min, size_band_max, source_url, verified_on) values
  ('mabogo_dinku', 'Mabogo Dinku', 'CEDA''s micro-enterprise finance product for small, citizen-owned businesses.', null, null, 'https://www.ceda.co.bw', '2026-11-21'),
  ('loan_small', 'CEDA loan (up to P1 million)', 'CEDA business finance for citizen-owned businesses, up to P1 million.', 0, 1000000, 'https://www.ceda.co.bw', '2026-11-21'),
  ('loan_medium', 'CEDA loan (up to P10 million)', 'CEDA business finance above P1 million and up to P10 million.', 1000000, 10000000, 'https://www.ceda.co.bw', '2026-11-21'),
  ('loan_large', 'CEDA loan (up to P50 million)', 'CEDA business finance above P10 million and up to P50 million.', 10000000, 50000000, 'https://www.ceda.co.bw', '2026-11-21'),
  ('training_mentoring', 'Training and Mentoring', 'CEDA''s business training and mentoring support for entrepreneurs.', null, null, 'https://www.ceda.co.bw', '2026-11-21'),
  ('lea_referral', 'LEA incubation referral', 'Referral to the Local Enterprise Authority, with which CEDA has a memorandum of agreement.', null, null, 'https://www.ceda.co.bw', '2026-11-21'),
  ('credit_guarantee', 'Credit Guarantee Scheme', 'A CEDA scheme that can help when a business lacks collateral.', null, null, 'https://www.ceda.co.bw', '2026-11-21'),
  ('venture_capital', 'CEDA Venture Capital Fund', 'Equity investment, including citizen and non-citizen joint ventures.', null, null, 'https://www.ceda.co.bw', '2026-11-21'),
  ('poultry_suite', 'Poultry Financial Suite', 'CEDA''s finance offer for the poultry value chain.', null, null, 'https://www.ceda.co.bw', '2026-11-21');

-- Seed pathway rules: our reading of public product descriptions. Every rule: confirm with CEDA.
insert into ceda.pathway_rules(priority, kind, track_key, conditions, route_key, route_label, explanation) values
  (10, 'primary', 'staff', '{}', 'process_pilot', 'Process owner and branch pilot', 'Staff ideas go to the owning department''s process owner for a branch pilot.'),
  (20, 'primary', 'citizen', '{"is_business": false}', 'no_finance', 'Implementation support and recognition', 'The idea is not a business, so no finance route applies.'),
  (25, 'primary', 'citizen', '{"needs_finance": false}', 'no_finance', 'Implementation support and recognition', 'No finance was requested.'),
  (30, 'primary', 'citizen', '{"business_stage": ["idea"]}', 'training_mentoring', 'Training and Mentoring', 'The idea is pre-revenue, so building business skills comes first.'),
  (40, 'primary', 'citizen', '{"business_stage": ["startup","existing"], "funding_max": 150000}', 'mabogo_dinku', 'Mabogo Dinku', 'A micro or small enterprise asking for a small amount (sample threshold P150,000; confirm with CEDA).'),
  (50, 'primary', 'citizen', '{"funding_max": 1000000}', 'loan_small', 'CEDA loan (up to P1 million)', 'Finance needed is up to P1 million.'),
  (60, 'primary', 'citizen', '{"funding_min": 1000000, "funding_max": 10000000}', 'loan_medium', 'CEDA loan (up to P10 million)', 'Finance needed is above P1 million and up to P10 million.'),
  (70, 'primary', 'citizen', '{"funding_min": 10000000, "funding_max": 50000000}', 'loan_large', 'CEDA loan (up to P50 million)', 'Finance needed is above P10 million and up to P50 million.'),
  (99, 'primary', null, '{}', 'officer_review', 'Talk to a CEDA officer', 'No rule matched exactly, so a CEDA officer advises on the route.'),
  (100, 'added', 'citizen', '{"business_stage": ["startup","existing"], "funding_max": 150000}', 'training_mentoring', 'Training and Mentoring', 'Micro enterprises are offered training and mentoring alongside finance.'),
  (105, 'added', 'citizen', '{"business_stage": ["startup"]}', 'lea_referral', 'LEA incubation referral', 'Start-ups can be referred to LEA incubation under CEDA''s MOA with LEA.'),
  (110, 'added', 'citizen', '{"collateral_shortfall": true}', 'credit_guarantee', 'Credit Guarantee Scheme', 'A collateral shortfall was flagged.'),
  (120, 'added', 'citizen', '{"wants_equity": true}', 'venture_capital', 'CEDA Venture Capital Fund', 'The team wants an equity partner.'),
  (130, 'added', 'citizen', '{"challenge_priority": "Poultry Financial Suite"}', 'poultry_suite', 'See the Poultry Financial Suite', 'The idea answers the poultry value chain challenge.');

insert into ceda.decline_reasons(code, label, suggested_next_step, needs_public_source) values
  ('not_aligned', 'Not aligned with CEDA''s mandate or Vision 2036', 'Look at the open challenges for a closer fit.', false),
  ('weak_evidence', 'Not enough evidence of the market or the need', 'Resubmit with evidence: buyers you have spoken to, quotes or sales.', false),
  ('not_feasible', 'Not feasible as described', 'Try Training and Mentoring, then resubmit with a simpler first step.', false),
  ('out_of_scope', 'Outside CEDA''s scope', 'We have suggested another organisation that can help.', false),
  ('already_awarded', 'Duplicates an idea already on CEDA''s public awards list', 'Answer the next challenge with a different angle.', false),
  ('market_exists', 'A similar business already trades in this market', 'Show what makes yours different and resubmit.', true),
  ('incomplete', 'Incomplete after the feedback limit', 'Resubmit with costs and the missing details.', false);

insert into ceda.kpis(key, track_key, label, unit, direction) values
  ('jobs_created', 'citizen', 'Jobs created', 'jobs', 'up'),
  ('youth_jobs', 'citizen', 'Jobs for youth', 'jobs', 'up'),
  ('women_jobs', 'citizen', 'Jobs for women', 'jobs', 'up'),
  ('citizen_ownership', 'citizen', 'Citizen ownership', '%', 'up'),
  ('hours_saved', 'staff', 'Hours saved per month', 'hours', 'up'),
  ('pula_saved', 'staff', 'Pula saved per year', 'BWP', 'up'),
  ('turnaround_days', 'staff', 'Turnaround', 'days', 'down');

insert into ceda.departments(name) values
  ('Branch Operations'), ('Credit'), ('Customer Experience'), ('Business Development'), ('ICT'), ('Finance');

insert into ceda.branches(name, is_sample) values
  ('Tutume', false), ('Gaborone (sample)', true), ('Francistown (sample)', true), ('Maun (sample)', true),
  ('Palapye (sample)', true), ('Kasane (sample)', true), ('Molepolole (sample)', true);

insert into ceda.business_hours(dow, opens, closes) values
  (0, null, null), (1, '09:00', '16:00'), (2, '09:00', '16:00'), (3, '09:00', '16:00'),
  (4, '09:00', '16:00'), (5, '09:00', '16:00'), (6, null, null);

-- Botswana public holidays (to be confirmed with CEDA and checked against the Government Gazette)
insert into ceda.holidays(day, name) values
  ('2026-12-25', 'Christmas Day'), ('2026-12-26', 'Boxing Day'), ('2026-12-28', 'Boxing Day (observed)'),
  ('2027-01-01', 'New Year''s Day'), ('2027-01-02', 'New Year Holiday'),
  ('2027-03-26', 'Good Friday'), ('2027-03-27', 'Holy Saturday'), ('2027-03-29', 'Easter Monday'),
  ('2027-05-01', 'Labour Day'), ('2027-05-06', 'Ascension Day'), ('2027-07-01', 'Sir Seretse Khama Day'),
  ('2027-07-19', 'President''s Day'), ('2027-07-20', 'President''s Day Holiday'),
  ('2027-09-30', 'Botswana Day'), ('2027-10-01', 'Botswana Day Holiday');

insert into ceda.regulators(name, abbreviation, remit, website, position) values
  ('Companies and Intellectual Property Authority', 'CIPA', 'Company registration, business names, patents, trademarks and copyright', 'https://www.cipa.co.bw', 1),
  ('Botswana Unified Revenue Service', 'BURS', 'Tax registration, VAT, tax clearance certificates', 'https://www.burs.org.bw', 2),
  ('Botswana Communications Regulatory Authority', 'BOCRA', 'Telecoms, broadcasting, postal and internet services', 'https://www.bocra.org.bw', 3),
  ('Botswana Bureau of Standards', 'BOBS', 'Product standards, testing and certification', 'https://www.bobstandards.bw', 4),
  ('Non-Bank Financial Institutions Regulatory Authority', 'NBFIRA', 'Micro-lenders, insurance, pensions and other non-bank finance', 'https://www.nbfira.org.bw', 5),
  ('Bank of Botswana', 'BoB', 'Banks, payments and foreign exchange', 'https://www.bankofbotswana.bw', 6),
  ('Competition and Consumer Authority', 'CCA', 'Competition and consumer protection', 'https://www.competitionauthority.co.bw', 7);

insert into ceda.support_sla(severity, example, first_response, resolution_target, position) values
  ('Critical', 'The portal is down, or nobody can sign in or submit', '1 hour, every day', '4 hours', 1),
  ('High', 'A key feature is broken for some users (for example, uploads fail)', '4 working hours', '1 working day', 2),
  ('Medium', 'Something works but is wrong or slow', '1 working day', '3 working days', 3),
  ('Low', 'A question, a typo or a small improvement', '2 working days', 'Next planned release', 4);

insert into ceda.faqs(category, question, answer_md, position) values
  ('Ideas', 'Who can submit an idea?', 'Citizens of Botswana can submit on the **Grow Botswana** track, alone or as a team. CEDA staff submit on the **Improve CEDA** track. You can also visit a branch and a CEDA officer can submit for you with your consent.', 1),
  ('Ideas', 'Does my idea have to be about technology?', 'No. New processes, better ways of working, products and services all count.', 2),
  ('Ideas', 'Who can see my idea?', 'Only you, and the CEDA staff assigned to review it. Other innovators never see your idea, and nobody can find out whether something similar has been submitted. Your idea is published only if it wins an award and you agree.', 3),
  ('Ideas', 'What is the idea receipt?', 'When you submit, we record a timestamp and a SHA-256 fingerprint of exactly what you submitted. It shows what the portal held and when. It is not a patent. For formal protection, contact CIPA.', 4),
  ('Evaluation', 'How are ideas judged?', 'At least two evaluators score each idea on CEDA''s six criteria: strategic alignment, originality, impact, feasibility, scalability and implementation capacity. A committee then decides.', 5),
  ('Evaluation', 'Does AI score my idea?', 'No. AI never scores, decides or picks a route. If you agree, it prepares a neutral summary for evaluators, quoting your own words. Names, ID numbers and contact details are removed first.', 6),
  ('After a decision', 'What happens if my idea is approved?', 'You get a recommended next step in CEDA''s own products, such as Mabogo Dinku, a CEDA loan or Training and Mentoring. It is a next step, not a funding approval: eligibility is decided through CEDA''s normal application process.', 7),
  ('After a decision', 'Can I challenge a decline?', 'Yes. Within 30 days you can request one review, on new information or because the process was not followed. A committee member who was not part of the decision hears it.', 8),
  ('Support', 'When is live chat open?', 'Monday to Friday, 09:00 to 16:00 Gaborone time, except public holidays. Outside those hours you can leave a message and we reply on the next working day.', 9);

insert into ceda.cms_pages(slug, title, body_md) values
  ('about', 'About CEDA Innovate', 'CEDA Innovate is where CEDA staff and citizens of Botswana bring ideas to CEDA, follow every step of the review, and get a clear next step in CEDA''s own products when an idea is approved.'),
  ('privacy', 'Privacy notice', 'We collect only what we need to review your idea: your name, contact details and what you submit. CEDA is the data controller. Data is hosted by Supabase in Frankfurt (EU) and served by Vercel; this is a cross-border transfer under Botswana''s Data Protection Act, protected by encryption, access controls and audit logs. You can download your data or ask us to delete it from your account page. Ideas declined more than 24 months ago are anonymised unless a review is open. Chat transcripts are deleted after 12 months.'),
  ('terms', 'Terms of use', 'By submitting you confirm the idea is yours or your team''s to share. CEDA reviews ideas in confidence. A recommended next step is not an offer of finance.'),
  ('support', 'Support', 'Report a problem through live chat during working hours, or leave a message at any time. We respond within the times below.');

insert into ceda.form_fields(track_key, step, key, label, help, kind, required, position, options) values
  ('citizen', 2, 'problem', 'What problem are you solving?', 'Describe who has the problem and how often.', 'textarea', true, 1, null),
  ('citizen', 2, 'who_affected', 'Who is affected?', 'For example: small poultry farmers in Central District.', 'text', true, 2, null),
  ('citizen', 3, 'solution', 'Your idea', 'What will you do, step by step?', 'textarea', true, 1, null),
  ('citizen', 3, 'difference', 'What makes it different?', 'What exists today, and why yours is better.', 'textarea', true, 2, null),
  ('citizen', 4, 'jobs_now', 'Jobs now', null, 'number', true, 1, null),
  ('citizen', 4, 'jobs_expected', 'Jobs in two years', null, 'number', true, 2, null),
  ('citizen', 4, 'youth_count', 'Young people (18-35) on the team', null, 'number', false, 3, null),
  ('citizen', 4, 'women_count', 'Women on the team', null, 'number', false, 4, null),
  ('citizen', 4, 'environment', 'Effect on the environment', 'Optional.', 'textarea', false, 5, null),
  ('citizen', 5, 'team', 'Who is on the team, and what do they do?', null, 'textarea', true, 1, null),
  ('citizen', 5, 'buyers', 'Who will pay for it, and how do you know?', 'Name buyers you have spoken to, if any.', 'textarea', true, 2, null),
  ('citizen', 5, 'cost_estimate', 'Rough cost to start (BWP)', null, 'money', true, 3, null),
  ('staff', 2, 'process', 'Which process does this improve?', null, 'text', true, 1, null),
  ('staff', 2, 'current_time', 'How long does it take now?', 'Per case or per month.', 'text', true, 2, null),
  ('staff', 2, 'frequency', 'How often does it happen?', null, 'text', true, 3, null),
  ('staff', 3, 'solution', 'Your idea', 'What would change, step by step?', 'textarea', true, 1, null),
  ('staff', 3, 'difference', 'Why this is better than today', null, 'textarea', true, 2, null),
  ('staff', 4, 'branches_affected', 'Branches or teams affected', null, 'text', true, 1, null),
  ('staff', 4, 'expected_measure', 'What will improve, and by how much?', 'For example: first answer in 2 days instead of 9.', 'textarea', true, 2, null),
  ('staff', 5, 'pilot_plan', 'How could we try it at one branch?', null, 'textarea', true, 1, null);

insert into ceda.required_documents(track_key, label, help, required, position) values
  ('citizen', 'Supporting document', 'A budget, photos, quotes or a short plan. PDF, JPG or PNG, up to 10 MB.', false, 1),
  ('staff', 'Supporting document', 'A process map, data or screenshots. PDF, JPG or PNG, up to 10 MB.', false, 1);

insert into ceda.ai_feature_flags(key, label, enabled) values
  ('evaluator_brief', 'Evaluator Brief', true),
  ('submission_coach', 'Submission Coach', true),
  ('after_hours_assistant', 'After-hours assistant', true);

insert into ceda.challenges(track_key, title, problem, priority_link, success_measure, opens_at, closes_at, status, owner_department_id) values
  ('citizen', 'Poultry value chain', 'Small poultry producers lose money on feed prices, cold storage and getting birds to market. How could producers work together to cut costs and reach buyers?', 'Poultry Financial Suite', 'More citizen-owned poultry businesses selling to formal buyers', '2026-11-01', '2027-01-31 23:59+02', 'published', (select id from ceda.departments where name = 'Business Development')),
  ('citizen', 'Reach rural entrepreneurs', 'Many entrepreneurs outside the main towns never hear about CEDA support, or find it hard to apply. How could CEDA reach them where they are?', null, 'More applications from rural districts', '2026-11-01', '2027-02-28 23:59+02', 'published', (select id from ceda.departments where name = 'Customer Experience')),
  ('staff', 'Faster first answers at branches', 'Applicants can wait a long time for a first answer after visiting a branch. How could branches give a useful first answer faster?', null, 'Days from first visit to first answer', '2026-11-01', '2027-01-15 23:59+02', 'published', (select id from ceda.departments where name = 'Branch Operations')),
  ('citizen', 'Youth agri-tech 2026', 'Technology that helps young farmers increase yields.', null, 'Youth-led agri businesses started', '2026-08-01', '2026-10-31 23:59+02', 'closed', (select id from ceda.departments where name = 'Business Development'));
