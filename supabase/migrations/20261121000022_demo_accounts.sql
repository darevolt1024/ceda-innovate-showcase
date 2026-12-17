-- Shared demo accounts for judging.
-- Judges cannot be expected to install an authenticator app, and one judge changing a shared
-- account's password or adding a code would lock the others out. Accounts listed here:
--   * skip staff two-step sign-in (mfa_ok() is true for them),
--   * cannot change their password or add an authenticator (checked in the app's server actions).
-- Staff MFA stays required for every other staff account (app_settings.require_staff_mfa).
-- The seed writes this list with the service role; nobody can read or change it through the API.
create table if not exists ceda.demo_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text not null default 'Shared judging demo account',
  created_at timestamptz not null default now()
);
alter table ceda.demo_accounts enable row level security;
alter table ceda.demo_accounts force row level security;
revoke all on ceda.demo_accounts from anon, authenticated;

-- Is the signed-in user a shared demo account?
create or replace function ceda.is_demo_account()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from ceda.demo_accounts where user_id = auth.uid());
$$;

create or replace function ceda.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
      or not coalesce((select (value)::boolean from ceda.app_settings where key = 'require_staff_mfa'), true)
      or ceda.is_demo_account();
$$;

revoke execute on function ceda.is_demo_account() from public, anon;
revoke execute on function ceda.mfa_ok() from public, anon;
grant execute on function ceda.is_demo_account(), ceda.mfa_ok() to authenticated;
