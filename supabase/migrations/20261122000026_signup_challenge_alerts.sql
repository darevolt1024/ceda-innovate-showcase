-- The sign-up form has an unticked "Email me when CEDA posts a new challenge" box.
-- Same as before, plus: the subscription row takes that choice from the sign-up metadata.
create or replace function ceda.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.is_anonymous, false) then return new; end if;
  insert into ceda.profiles(id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  insert into ceda.user_roles(user_id, role_key) values (new.id, 'innovator') on conflict do nothing;
  insert into ceda.subscriptions(user_id, email_new_challenges)
  values (new.id, coalesce((new.raw_user_meta_data ->> 'email_new_challenges')::boolean, false))
  on conflict do nothing;
  if new.raw_user_meta_data ? 'terms_version' then
    insert into ceda.consents(user_id, purpose, version, granted)
    values (new.id, 'terms', new.raw_user_meta_data ->> 'terms_version', true),
           (new.id, 'privacy', new.raw_user_meta_data ->> 'terms_version', true);
  end if;
  return new;
end $$;
