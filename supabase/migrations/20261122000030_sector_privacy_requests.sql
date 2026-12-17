-- 1. Sector on citizen ideas: the breakdown ministries and Statistics Botswana ask for first.
-- The idea form is built from form_fields, so this one row adds a required dropdown to the
-- citizen wizard, the branch-assisted form and the edit page; submit_idea already enforces it.
-- Already-submitted ideas have no sector and show as "Not given" in the reports.
insert into ceda.form_fields(track_key, step, key, label, help, kind, required, position, options) values
  ('citizen', 2, 'sector', 'Which sector is your idea in?', 'Choose the closest one. If none fits, choose Other.', 'select', true, 3,
   '["Agriculture and agro-processing","Manufacturing","Tourism and hospitality","Technology and digital","Retail and wholesale trade","Construction and property","Transport and logistics","Mining and energy","Creative industries","Health and social care","Education and training","Financial services","Other"]')
on conflict (track_key, key) do nothing;

-- 2. Privacy notice: the retention rules are not automated yet, so don't state them as done.
update ceda.cms_pages set body_md = replace(body_md,
  'Ideas declined more than 24 months ago are anonymised unless a review is open. Chat transcripts are deleted after 12 months.',
  'In the production service, ideas declined more than 24 months ago will be anonymised unless a review is open, and chat transcripts deleted after 12 months. This prototype holds sample data and does not run these deletions automatically yet.')
where slug = 'privacy';
