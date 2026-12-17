-- Similar-idea threshold raised from 0.18 to 0.30 (fewer weak matches). The function bodies in
-- 20261121000002_functions.sql now use 0.30; this file re-applies them to databases already migrated.

create or replace function ceda.similar_ideas_for_submitter(p_idea uuid)
returns table(idea_id uuid, ref text, title text, relation text, similarity real)
language plpgsql stable security definer set search_path = '' as $$
declare v ceda.ideas;
begin
  select * into v from ceda.ideas where id = p_idea;
  if v.owner_id is distinct from auth.uid() and not (v.is_assisted and v.submitted_by = auth.uid()) then
    raise exception 'Not your idea' using errcode = '42501';
  end if;
  -- Filter BEFORE ranking so hidden ideas never influence results or timing.
  return query
  with candidates as (
    select o.id, o.ref, o.title, o.summary,
           case when o.owner_id = v.owner_id then 'your_earlier_idea' else 'awarded_idea' end as relation
    from ceda.ideas o
    where o.id <> v.id
      and ((v.owner_id is not null and o.owner_id = v.owner_id) or (o.published_award and o.award_consent))
  )
  select c.id, c.ref, c.title, c.relation,
         extensions.similarity(c.title || ' ' || c.summary, v.title || ' ' || v.summary) as sim
  from candidates c
  where extensions.similarity(c.title || ' ' || c.summary, v.title || ' ' || v.summary) > 0.30
  order by sim desc limit 3;
end $$;

create or replace function ceda.similar_ideas_for_staff(p_idea uuid)
returns table(idea_id uuid, ref text, title text, stage_key text, similarity real, first_receipt_at timestamptz, this_receipt_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v ceda.ideas;
begin
  if not (ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
          or exists (select 1 from ceda.assignments a where a.idea_id = p_idea and a.evaluator_id = auth.uid()
                     and a.coi_status = 'none' and ceda.has_staff_role('evaluator'))) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  select * into v from ceda.ideas where id = p_idea;
  return query
  select o.id, o.ref, o.title, o.stage_key,
         extensions.similarity(o.title || ' ' || o.summary, v.title || ' ' || v.summary) as sim,
         (select min(r.issued_at) from ceda.idea_receipts r where r.idea_id = o.id),
         (select min(r.issued_at) from ceda.idea_receipts r where r.idea_id = v.id)
  from ceda.ideas o
  where o.id <> v.id and o.stage_key <> 'draft'
    and extensions.similarity(o.title || ' ' || o.summary, v.title || ' ' || v.summary) > 0.30
  order by sim desc limit 5;
end $$;
