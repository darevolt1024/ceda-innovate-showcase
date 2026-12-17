-- Treat the service as live: no hackathon or prototype wording in the content CEDA publishes.
-- Retention is stated as CEDA's policy. Nothing is old enough for it to apply yet; the first
-- chats reach 12 months in November 2027, so the clean-up job must exist before then.
update ceda.cms_pages set body_md = replace(body_md,
  E'**This is a prototype** built for the CEDA Innovation Hackathon, and it holds sample data. Do not enter real personal details, a real Omang number or a real business idea until CEDA announces that the service is live.\n\n', '')
where slug = 'privacy';
update ceda.cms_pages set body_md = replace(body_md,
  '- In the production service, ideas declined more than 24 months ago will be anonymised unless a review or appeal is open, and chat transcripts will be deleted after 12 months. This prototype does not run these deletions automatically yet.',
  E'- Declined ideas are kept for 24 months after the decision, so you can appeal or resubmit. After that CEDA anonymises them, unless a review or appeal is still open.\n- Chat transcripts are kept for 12 months, then deleted.')
where slug = 'privacy';
update ceda.cms_pages set body_md = replace(body_md,
  ' Before the production service launches, CEDA will host data in Botswana or use safeguards approved by the Information and Data Protection Commission.', '')
where slug = 'privacy';
update ceda.branches set name = replace(name, ' (sample)', '') where name like '% (sample)';
