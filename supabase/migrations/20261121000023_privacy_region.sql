-- The database moved to Ireland (eu-west-1); keep the privacy notice in step with the status page.
update ceda.cms_pages set body_md = replace(body_md, 'Supabase in Frankfurt (EU)', 'Supabase in Ireland (EU)')
where slug = 'privacy';
