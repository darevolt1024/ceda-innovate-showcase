-- Seed helper only (created and dropped by scripts/seed-demo.ts). Never part of a migration.
-- Spreads one idea's history across the past p_days, during Gaborone working hours, and moves
-- every related timestamp with it. Receipts are re-hashed because issued_at is part of the payload.

create temp table if not exists seed_m(id bigint primary key, orig timestamptz, i bigint, new_at timestamptz);

-- Map an original (seed-time) timestamp to its new time: the latest history step at or before it,
-- plus the same small gap. Anything before the first step lands two days before it.
create or replace function seed_map(p_ts timestamptz) returns timestamptz language sql stable as $$
  -- A NULL stays NULL (an unsubmitted assignment must stay open for scoring).
  select case when p_ts is null then null else coalesce(
    (select m.new_at + (p_ts - m.orig) from seed_m m where m.orig <= p_ts order by m.orig desc, m.i desc limit 1),
    (select m.new_at - interval '2 days' from seed_m m order by m.i limit 1),
    p_ts) end;
$$ ;

create or replace function seed_backdate(p_idea uuid, p_days int) returns void language plpgsql as $$
declare
  t text;
  tables text[] := array['ideas','idea_versions','idea_receipts','stage_history','decisions','appeals','assignments',
                         'idea_messages','impact_milestones','notifications','audit_log','pathways','scores'];
  n int; r record; v_prev timestamptz; v_new timestamptz;
begin
  foreach t in array tables loop execute format('alter table ceda.%I disable trigger user', t); end loop;

  delete from seed_m;
  insert into seed_m(id, orig, i)
  select h.id, h.created_at, row_number() over (order by h.created_at, h.id) - 1
  from ceda.stage_history h where h.idea_id = p_idea;
  select count(*) into n from seed_m;

  v_prev := null;
  for r in select * from seed_m order by i loop
    v_new := ((((now() - make_interval(days => p_days)) at time zone 'Africa/Gaborone')::date
               + (floor(p_days * 0.85 * r.i / greatest(n - 1, 1)))::int)
              + time '09:00' + make_interval(mins => ((r.i * 53 + p_days * 7) % 400)::int)) at time zone 'Africa/Gaborone';
    v_new := v_new + make_interval(days => case extract(isodow from v_new at time zone 'Africa/Gaborone')::int when 6 then 2 when 7 then 1 else 0 end);
    if v_prev is not null and v_new <= v_prev then v_new := v_prev + interval '47 minutes'; end if;
    update seed_m set new_at = v_new where id = r.id;
    v_prev := v_new;
  end loop;

  -- dependent rows first (they map from original times, which the history update below changes)
  update ceda.idea_versions set created_at = seed_map(created_at) where idea_id = p_idea;
  update ceda.decisions set created_at = seed_map(created_at) where idea_id = p_idea;
  update ceda.assignments set created_at = seed_map(created_at), coi_declared_at = seed_map(coi_declared_at),
         submitted_at = seed_map(submitted_at) where idea_id = p_idea;
  update ceda.scores set updated_at = seed_map(updated_at) where idea_id = p_idea;
  update ceda.idea_messages set created_at = seed_map(created_at) where idea_id = p_idea;
  update ceda.impact_milestones set created_at = seed_map(created_at) where idea_id = p_idea;
  update ceda.notifications set created_at = seed_map(created_at) where idea_id = p_idea;
  update ceda.audit_log set at = seed_map(at) where idea_id = p_idea;
  update ceda.pathways set created_at = seed_map(created_at), confirmed_at = seed_map(confirmed_at) where idea_id = p_idea;
  update ceda.appeals a set requested_at = seed_map(a.requested_at),
         deadline_at = (select d.created_at from ceda.decisions d where d.id = a.decision_id) + interval '30 days'
   where a.idea_id = p_idea;
  update ceda.idea_receipts set issued_at = seed_map(issued_at) where idea_id = p_idea;
  update ceda.idea_receipts set
    canonical_payload = jsonb_set(canonical_payload, '{issued_at}', to_jsonb(to_char(issued_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')))
   where idea_id = p_idea;
  update ceda.idea_receipts set sha256 = encode(extensions.digest(canonical_payload::text, 'sha256'), 'hex') where idea_id = p_idea;
  update ceda.ideas set created_at = seed_map(created_at), submitted_at = seed_map(submitted_at),
         stage_entered_at = seed_map(stage_entered_at), updated_at = seed_map(updated_at) where id = p_idea;
  update ceda.stage_history h set created_at = m.new_at from seed_m m where m.id = h.id;

  foreach t in array tables loop execute format('alter table ceda.%I enable trigger user', t); end loop;
end $$;
