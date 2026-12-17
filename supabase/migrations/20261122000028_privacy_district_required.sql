-- District is now required at sign-up, so the privacy notice no longer says "if you choose".
update ceda.cms_pages set body_md = replace(body_md,
  'If you choose to tell us your district, CEDA committee members and reviewers see it only as totals per district, never next to your name.',
  'We also ask for your mobile number, so the Innovation Unit can call you about your idea, and the district you live in. CEDA committee members and reviewers see districts only as totals per district, never next to your name.')
where slug = 'privacy';
