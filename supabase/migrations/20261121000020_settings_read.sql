-- Let signed-in staff read the require_staff_mfa switch, so getSession() honours it for
-- every staff role, not only admins. It is a plain boolean and not sensitive. Idempotent.
drop policy if exists "read" on ceda.app_settings;
create policy "read" on ceda.app_settings for select
  using (key in ('chat_always_open', 'theme', 'require_staff_mfa') or ceda.has_staff_role('admin'));
