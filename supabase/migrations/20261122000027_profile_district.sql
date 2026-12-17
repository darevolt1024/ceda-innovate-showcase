-- Optional district on the profile, asked at sign-up, so CEDA can see which areas it reaches
-- (the "Reach rural entrepreneurs" challenge measures "more applications from rural districts").
-- Only totals leave the database, and only to committee members and reviewers (evaluators).
alter table ceda.profiles add column district text
  check (district in ('Central','Chobe','Ghanzi','Kgalagadi','Kgatleng','Kweneng','North-East','North-West',
                      'South-East','Southern','Gaborone','Francistown','Jwaneng','Lobatse','Selebi-Phikwe','Sowa Town'));

-- Same as migration 26, plus the district from the sign-up metadata (unknown values become null).
create or replace function ceda.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare d text := new.raw_user_meta_data ->> 'district';
begin
  if coalesce(new.is_anonymous, false) then return new; end if;
  if d not in ('Central','Chobe','Ghanzi','Kgalagadi','Kgatleng','Kweneng','North-East','North-West',
               'South-East','Southern','Gaborone','Francistown','Jwaneng','Lobatse','Selebi-Phikwe','Sowa Town') then
    d := null;
  end if;
  insert into ceda.profiles(id, full_name, email, phone, district)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.raw_user_meta_data ->> 'phone', d)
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

-- Citizen innovators and their submitted ideas per district. Committee and evaluators only
-- (with two-step sign-in). Counts under 5 come back null so a small district can't point to a person.
create or replace function ceda.district_report()
returns table(district text, innovators int, ideas int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (ceda.has_staff_role('committee') or ceda.has_staff_role('evaluator')) then
    raise exception 'Only committee members and reviewers can see district totals' using errcode = '42501';
  end if;
  return query
    with p as (
      select coalesce(pr.district, 'Not given') as d, pr.id
      from ceda.profiles pr
      join ceda.user_roles ur on ur.user_id = pr.id and ur.role_key = 'innovator'
      where not pr.is_staff
    ), counts as (
      select p.d, count(distinct p.id)::int as people, count(i.id)::int as subs
      from p left join ceda.ideas i on i.owner_id = p.id and i.submitted_at is not null
      group by p.d
    )
    select c.d, case when c.people < 5 then null else c.people end,
                case when c.subs < 5 then null else c.subs end
    from counts c order by c.d = 'Not given', c.people desc;
end $$;
revoke execute on function ceda.district_report() from public, anon;
grant execute on function ceda.district_report() to authenticated;

-- Privacy notice: say that we ask for the district and who sees it.
update ceda.cms_pages set body_md = replace(body_md,
  'your name, contact details and what you submit.',
  'your name, contact details and what you submit. If you choose to tell us your district, CEDA committee members and reviewers see it only as totals per district, never next to your name.')
where slug = 'privacy';
