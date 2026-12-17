-- Omang number, asked at sign-up so CEDA can later confirm a person is a citizen and eligible.
-- Kept in its own table, not on profiles: profiles can be read by admins and some staff,
-- this table only by the person themselves (the server writes it at sign-up with the service role).
create table ceda.omang_numbers (
  user_id uuid primary key references ceda.profiles(id) on delete cascade,
  omang text not null check (omang ~ '^\d{9}$'),
  updated_at timestamptz not null default now()
);
alter table ceda.omang_numbers enable row level security;
create policy "self read" on ceda.omang_numbers for select to authenticated using (user_id = auth.uid());
create policy "self insert" on ceda.omang_numbers for insert to authenticated with check (user_id = auth.uid());
create policy "self update" on ceda.omang_numbers for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on ceda.omang_numbers to authenticated;
grant all on ceda.omang_numbers to service_role;

update ceda.cms_pages set body_md = replace(body_md,
  'We also ask for your mobile number,',
  'We ask for your Omang number so CEDA can confirm you are a citizen and eligible for support. It is stored on its own and is not shown to reviewers. We also ask for your mobile number,')
where slug = 'privacy';
