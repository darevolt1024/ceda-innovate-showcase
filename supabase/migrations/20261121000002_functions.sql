-- CEDA Innovate: functions and triggers
-- Every stage change goes through _move_stage(), called only by the permission-checked
-- functions below. Clients can never write ideas.stage_key directly (guard trigger).

alter table ceda.ideas add column return_stage text references ceda.stages(key);

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
create or replace function ceda.has_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from ceda.user_roles where user_id = auth.uid() and role_key = p_role);
$$;

-- Staff roles also need an MFA (aal2) session when require_staff_mfa is on.
create or replace function ceda.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
      or not coalesce((select (value)::boolean from ceda.app_settings where key = 'require_staff_mfa'), true);
$$;

create or replace function ceda.has_staff_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select ceda.has_role(p_role) and ceda.mfa_ok();
$$;

create or replace function ceda.is_ceda_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from ceda.user_roles ur join ceda.roles r on r.key = ur.role_key
    where ur.user_id = auth.uid() and r.is_staff_role
  ) and ceda.mfa_ok();
$$;

create or replace function ceda.my_roles()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(role_key order by role_key), '{}') from ceda.user_roles where user_id = auth.uid();
$$;

-- Can the current user see this idea's timeline (not necessarily scores)?
create or replace function ceda.can_view_idea(p_idea uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from ceda.ideas i
    where i.id = p_idea and (
      i.owner_id = auth.uid()
      or (i.is_assisted and i.submitted_by = auth.uid() and ceda.has_staff_role('branch_officer')
          and not exists (select 1 from ceda.assisted_consents c where c.idea_id = i.id and c.withdrawn_at is not null))
      or ceda.has_staff_role('admin')
      or (ceda.has_staff_role('committee') and i.stage_key <> 'draft')
      or exists (select 1 from ceda.assignments a where a.idea_id = i.id and a.evaluator_id = auth.uid()
                 and a.coi_status <> 'declared' and ceda.has_staff_role('evaluator'))
      or (ceda.has_staff_role('process_owner') and i.track_key = 'staff'
          and i.stage_key not in ('draft','submitted')
          and i.department_id = (select p.department_id from ceda.profiles p where p.id = auth.uid()))
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------
create or replace function ceda.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger ideas_touch before update on ceda.ideas for each row execute function ceda.touch_updated_at();

create or replace function ceda.guard_idea_stage()
returns trigger language plpgsql as $$
begin
  if new.stage_key is distinct from old.stage_key and coalesce(current_setting('app.stage_move', true), '') <> 'on' then
    raise exception 'Stage can only change through transition functions' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.stage_key <> 'draft' and coalesce(current_setting('app.stage_move', true), '') <> 'on'
     and (new.title, new.summary, new.answers, new.track_key) is distinct from (old.title, old.summary, old.answers, old.track_key)
     and old.stage_key <> 'feedback' then
    raise exception 'A submitted idea can only be edited when CEDA asks for more information' using errcode = '42501';
  end if;
  -- Columns a client may never change directly (only security-definer functions, which run as the owner role).
  if current_user in ('authenticated', 'anon')
     and (new.owner_id, new.submitted_by, new.is_assisted, new.ref, new.current_version, new.info_loops,
          new.published_award, new.submitted_at, new.return_stage, new.track_key)
         is distinct from
         (old.owner_id, old.submitted_by, old.is_assisted, old.ref, old.current_version, old.info_loops,
          old.published_award, old.submitted_at, old.return_stage, old.track_key) then
    raise exception 'That field cannot be changed here' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger ideas_guard_stage before update on ceda.ideas for each row execute function ceda.guard_idea_stage();

create or replace function ceda.forbid_change()
returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name using errcode = '42501'; end $$;

create trigger audit_log_append_only before update or delete on ceda.audit_log for each row execute function ceda.forbid_change();
create trigger receipts_append_only before update or delete on ceda.idea_receipts for each row execute function ceda.forbid_change();
create trigger stage_history_append_only before update or delete on ceda.stage_history for each row execute function ceda.forbid_change();

-- Audit trigger: one row per insert/update/delete on audited tables.
create or replace function ceda.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_idea uuid;
begin
  v_idea := case when tg_table_name = 'ideas' then (v_row ->> 'id')::uuid
                 when v_row ? 'idea_id' then (v_row ->> 'idea_id')::uuid end;
  -- never copy secrets into the log
  v_new := v_new - 'otp_hash' - 'claim_token_hash';
  v_old := v_old - 'otp_hash' - 'claim_token_hash';
  insert into ceda.audit_log(actor_id, action, table_name, row_id, idea_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name,
          coalesce(v_row ->> 'id', v_row ->> 'key', v_row ->> 'idea_id', v_row ->> 'user_id', v_row ->> 'slug'),
          v_idea, v_old, v_new);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['ideas','assignments','scores','decisions','pathways','appeals','user_roles','criteria',
    'pathway_rules','form_fields','required_documents','challenges','cms_pages','faqs','regulators','support_sla',
    'ai_feature_flags','app_settings','attachments','assisted_consents','impact_milestones','decline_reasons',
    'business_hours','holidays','chat_agents','kpis','dsr_requests','idea_messages']
  loop
    execute format('create trigger %I after insert or update or delete on ceda.%I for each row execute function ceda.audit_row()', 'audit_' || t, t);
  end loop;
end $$;

-- Write an explicit audit event (for reads that matter, refusals, AI calls).
create or replace function ceda.log_event(p_action text, p_idea uuid default null, p_detail jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into ceda.audit_log(actor_id, action, idea_id, new_data) values (auth.uid(), p_action, p_idea, p_detail);
$$;

-- New auth user -> profile + innovator role + alert subscription.
create or replace function ceda.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.is_anonymous, false) then return new; end if;
  insert into ceda.profiles(id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email, new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  insert into ceda.user_roles(user_id, role_key) values (new.id, 'innovator') on conflict do nothing;
  insert into ceda.subscriptions(user_id) values (new.id) on conflict do nothing;
  if new.raw_user_meta_data ? 'terms_version' then
    insert into ceda.consents(user_id, purpose, version, granted)
    values (new.id, 'terms', new.raw_user_meta_data ->> 'terms_version', true),
           (new.id, 'privacy', new.raw_user_meta_data ->> 'terms_version', true);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function ceda.handle_new_user();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create or replace function ceda._notify(p_user uuid, p_idea uuid, p_kind text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_email text; v_wants boolean;
begin
  if p_user is null then return; end if;
  insert into ceda.notifications(user_id, idea_id, kind, title, body, link) values (p_user, p_idea, p_kind, p_title, p_body, p_link);
  select p.email, coalesce(s.email_status_updates, true) into v_email, v_wants
    from ceda.profiles p left join ceda.subscriptions s on s.user_id = p.id where p.id = p_user;
  if v_email is not null and v_wants then
    -- Email carries the reference and a link only. Never idea content.
    insert into ceda.email_outbox(user_id, to_email, template, payload)
    values (p_user, v_email, 'status_update', jsonb_build_object('title', p_title, 'link', p_link,
            'ref', (select ref from ceda.ideas where id = p_idea)));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Stage machine
-- ---------------------------------------------------------------------------
create or replace function ceda._move_stage(p_idea uuid, p_to text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_from text; v_owner uuid; v_label text; v_ref text;
begin
  select stage_key, owner_id, ref into v_from, v_owner, v_ref from ceda.ideas where id = p_idea for update;
  if v_from is null then raise exception 'Idea not found'; end if;
  perform set_config('app.stage_move', 'on', true);
  update ceda.ideas set stage_key = p_to, stage_entered_at = now() where id = p_idea;
  perform set_config('app.stage_move', 'off', true);
  insert into ceda.stage_history(idea_id, from_stage, to_stage, actor_id, note) values (p_idea, v_from, p_to, auth.uid(), p_note);
  select public_label into v_label from ceda.stages where key = p_to;
  perform ceda._notify(v_owner, p_idea, 'stage',
    case p_to
      when 'feedback' then 'CEDA has a question about your idea'
      when 'approved' then 'Your idea has been approved'
      when 'declined' then 'A decision has been made on your idea'
      when 'awarded' then 'Your idea has been recognised'
      else 'Your idea has moved to: ' || (select label from ceda.stages where key = p_to)
    end,
    v_ref || ' is now at ' || v_label || '.', '/portal/ideas/' || p_idea);
end $$;

create or replace function ceda._can_act(p_idea uuid, p_actor text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_actor
    when 'owner' then exists (select 1 from ceda.ideas where id = p_idea and owner_id = auth.uid())
    when 'admin' then ceda.has_staff_role('admin')
    when 'committee' then ceda.has_staff_role('committee')
    when 'process_owner' then ceda.has_staff_role('process_owner') and exists (
      select 1 from ceda.ideas i join ceda.profiles p on p.id = auth.uid()
      where i.id = p_idea and i.track_key = 'staff' and i.department_id = p.department_id)
    else false end;
$$;

-- Generic transition for simple moves (screening, evaluation, adjudication, pilot, implemented, awarded, withdrawn).
create or replace function ceda.transition_idea(p_idea uuid, p_to text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_idea ceda.ideas; v_ok boolean;
begin
  select * into v_idea from ceda.ideas where id = p_idea;
  if not found then raise exception 'Idea not found'; end if;
  select bool_or(ceda._can_act(p_idea, t.actor)) into v_ok
    from ceda.stage_transitions t
    where t.from_stage = v_idea.stage_key and t.to_stage = p_to
      and (t.track_key is null or t.track_key = v_idea.track_key) and t.actor <> 'system';
  if not coalesce(v_ok, false) then
    perform ceda.log_event('transition_refused', p_idea, jsonb_build_object('from', v_idea.stage_key, 'to', p_to));
    raise exception 'You cannot move this idea from % to %', v_idea.stage_key, p_to using errcode = '42501';
  end if;
  if p_to = 'evaluation' and (select count(*) from ceda.assignments where idea_id = p_idea and coi_status <> 'declared') < 2 then
    raise exception 'Assign at least two evaluators without a conflict before evaluation starts';
  end if;
  if p_to = 'adjudication' and (select count(*) from ceda.assignments where idea_id = p_idea and submitted_at is not null) < 2 then
    raise exception 'At least two evaluators must submit scores before adjudication';
  end if;
  if p_to = 'awarded' then
    update ceda.ideas set published_award = award_consent where id = p_idea;
  end if;
  perform ceda._move_stage(p_idea, p_to, p_note);
end $$;

-- ---------------------------------------------------------------------------
-- Receipts: SHA-256 over a canonical JSON of the submitted version.
-- jsonb::text is deterministic (keys are stored sorted), so the same content
-- always gives the same hash. Hashing happens in the same transaction as the
-- stage change, so content cannot change between hashing and submitting.
-- ---------------------------------------------------------------------------
create or replace function ceda._canonical_payload(p_idea uuid, p_version int, p_issued timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'idea_ref', i.ref,
    'version', v.version_no,
    'track', i.track_key,
    'challenge_id', i.challenge_id,
    'title', v.title,
    'summary', v.summary,
    'answers', v.answers,
    'facts', v.facts,
    'owner_id', i.owner_id,
    'attachments_sha256', coalesce((select jsonb_agg(a.sha256 order by a.sha256) from ceda.attachments a
                                    where a.idea_id = i.id and a.scan_status = 'clean' and a.created_at <= p_issued), '[]'::jsonb),
    'issued_at', to_char(p_issued at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
  from ceda.ideas i join ceda.idea_versions v on v.idea_id = i.id and v.version_no = p_version
  where i.id = p_idea;
$$;

create or replace function ceda._issue_receipt(p_idea uuid, p_version int)
returns text language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := now(); v_payload jsonb; v_id text;
begin
  v_payload := ceda._canonical_payload(p_idea, p_version, v_now);
  v_id := 'RCPT-2026-' || lpad(nextval('ceda.receipt_seq')::text, 6, '0');
  insert into ceda.idea_receipts(id, idea_id, version_no, owner_id, sha256, canonical_payload, issued_at)
  values (v_id, p_idea, p_version, (select owner_id from ceda.ideas where id = p_idea),
          encode(extensions.digest(v_payload::text, 'sha256'), 'hex'), v_payload, v_now);
  return v_id;
end $$;

-- Recompute the hash from the stored version and compare. Anyone holding a receipt id
-- learns only whether it is genuine, plus the reference, version and time.
create or replace function ceda.verify_receipt(p_receipt text, p_sha256 text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ceda.idea_receipts; v_payload jsonb; v_hash text; v_ver ceda.idea_versions;
begin
  select * into r from ceda.idea_receipts where id = upper(trim(p_receipt));
  if not found then return jsonb_build_object('found', false); end if;
  select * into v_ver from ceda.idea_versions where idea_id = r.idea_id and version_no = r.version_no;
  v_payload := r.canonical_payload;
  v_hash := encode(extensions.digest(v_payload::text, 'sha256'), 'hex');
  return jsonb_build_object(
    'found', true,
    'receipt', r.id,
    'idea_ref', v_payload ->> 'idea_ref',
    'version', r.version_no,
    'issued_at', r.issued_at,
    'sha256', r.sha256,
    'hash_matches', v_hash = r.sha256,
    'content_matches', (v_payload -> 'title') = to_jsonb(v_ver.title) and (v_payload -> 'summary') = to_jsonb(v_ver.summary)
                        and (v_payload -> 'answers') = v_ver.answers,
    'supplied_hash_matches', case when p_sha256 is null then null else lower(trim(p_sha256)) = r.sha256 end);
end $$;

-- ---------------------------------------------------------------------------
-- Submit / resubmit
-- ---------------------------------------------------------------------------
create or replace function ceda.submit_idea(p_idea uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v ceda.ideas;
  v_missing text[];
  v_version int;
  v_receipt text;
  v_to text;
  v_consent ceda.assisted_consents;
begin
  select * into v from ceda.ideas where id = p_idea for update;
  if not found then raise exception 'Idea not found'; end if;

  if v.is_assisted then
    if not (v.submitted_by = auth.uid() and ceda.has_staff_role('branch_officer')) and v.owner_id is distinct from auth.uid() then
      raise exception 'Only the assisting officer or the citizen can submit this idea' using errcode = '42501';
    end if;
    select * into v_consent from ceda.assisted_consents where idea_id = p_idea;
    if not found or v_consent.withdrawn_at is not null
       or not (v_consent.otp_verified_at is not null or (v_consent.method = 'signed_form' and v_consent.form_attachment_id is not null)) then
      raise exception 'Record the citizen''s consent before submitting' using errcode = '23514';
    end if;
  elsif v.owner_id is distinct from auth.uid() then
    raise exception 'Only the owner can submit this idea' using errcode = '42501';
  end if;

  if v.stage_key not in ('draft','feedback') then
    raise exception 'This idea has already been submitted';
  end if;

  if v.challenge_id is not null and v.stage_key = 'draft' and exists (
      select 1 from ceda.challenges c where c.id = v.challenge_id and (c.status <> 'published' or c.closes_at < now())) then
    raise exception 'This challenge has closed. Submit it as an open idea instead.';
  end if;

  -- Required fields (admin-configurable per track)
  select array_agg(f.label order by f.step, f.position) into v_missing
  from ceda.form_fields f
  where f.track_key = v.track_key and f.active and f.required
    and coalesce(nullif(trim(v.answers ->> f.key), ''), null) is null;
  if length(trim(v.title)) < 5 then v_missing := array_prepend('Idea title', coalesce(v_missing, '{}')); end if;
  if length(trim(v.summary)) < 40 then v_missing := array_prepend('Short summary (at least 40 characters)', coalesce(v_missing, '{}')); end if;
  if v_missing is not null and array_length(v_missing, 1) > 0 then
    raise exception 'Please complete: %', array_to_string(v_missing, ', ') using errcode = '23514';
  end if;
  if exists (select 1 from ceda.attachments where idea_id = p_idea and scan_status = 'pending') then
    raise exception 'Wait for your documents to finish checking before you submit';
  end if;

  v_version := v.current_version + 1;
  insert into ceda.idea_versions(idea_id, version_no, title, summary, answers, facts, created_by)
  values (p_idea, v_version, v.title, v.summary, v.answers,
          jsonb_build_object('is_business', v.is_business, 'business_stage', v.business_stage,
            'citizen_ownership_pct', v.citizen_ownership_pct, 'funding_needed', v.funding_needed,
            'collateral_shortfall', v.collateral_shortfall, 'wants_equity', v.wants_equity),
          auth.uid());
  update ceda.ideas set current_version = v_version, submitted_at = coalesce(submitted_at, now()) where id = p_idea;

  if v.stage_key = 'draft' then
    v_to := 'submitted';
  else
    v_to := coalesce(v.return_stage, 'evaluation');
    update ceda.ideas set return_stage = null where id = p_idea;
  end if;

  v_receipt := ceda._issue_receipt(p_idea, v_version);
  perform ceda._move_stage(p_idea, v_to, case when v_version > 1 then 'Resubmitted as version ' || v_version else 'Submitted' end);

  -- tell the evaluators when a resubmission comes back
  if v_version > 1 then
    perform ceda._notify(a.evaluator_id, p_idea, 'resubmitted', v.ref || ' was resubmitted as version ' || v_version,
                           'The innovator answered your question.', '/staff/evaluate/' || p_idea)
    from ceda.assignments a where a.idea_id = p_idea and a.coi_status <> 'declared';
  end if;

  return jsonb_build_object('receipt', v_receipt, 'version', v_version, 'stage', v_to);
end $$;

create or replace function ceda.withdraw_idea(p_idea uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from ceda.ideas where id = p_idea and owner_id = auth.uid()
                 and stage_key not in ('draft','awarded','implemented','withdrawn','declined')) then
    raise exception 'You can only withdraw your own idea while it is in progress' using errcode = '42501';
  end if;
  perform ceda._move_stage(p_idea, 'withdrawn', coalesce(p_reason, 'Withdrawn by the innovator'));
end $$;

-- ---------------------------------------------------------------------------
-- Evaluation
-- ---------------------------------------------------------------------------
create or replace function ceda.assign_evaluator(p_idea uuid, p_evaluator uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v ceda.ideas;
begin
  if not ceda.has_staff_role('admin') then raise exception 'Only admins assign evaluators' using errcode = '42501'; end if;
  select * into v from ceda.ideas where id = p_idea;
  if v.stage_key not in ('screening','evaluation') then raise exception 'Evaluators are assigned during screening or evaluation'; end if;
  if not exists (select 1 from ceda.user_roles where user_id = p_evaluator and role_key = 'evaluator') then
    raise exception 'That person is not an evaluator';
  end if;
  if p_evaluator = v.owner_id or p_evaluator = v.submitted_by then
    raise exception 'The innovator or assisting officer cannot evaluate this idea' using errcode = '23514';
  end if;
  insert into ceda.assignments(idea_id, evaluator_id, assigned_by) values (p_idea, p_evaluator, auth.uid()) on conflict do nothing;
  perform ceda._notify(p_evaluator, p_idea, 'assigned', 'New idea to evaluate: ' || v.ref, 'Declare any conflict, then score.', '/staff/evaluate/' || p_idea);
end $$;

create or replace function ceda.declare_coi(p_idea uuid, p_has_conflict boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not ceda.has_staff_role('evaluator') then raise exception 'Evaluators only' using errcode = '42501'; end if;
  update ceda.assignments set coi_status = case when p_has_conflict then 'declared' else 'none' end,
         coi_note = p_note, coi_declared_at = now()
   where idea_id = p_idea and evaluator_id = auth.uid() and coi_status = 'pending';
  if not found then raise exception 'No pending assignment for this idea'; end if;
end $$;

create or replace function ceda.submit_scores(p_idea uuid, p_overall text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_missing int;
begin
  if not exists (select 1 from ceda.assignments where idea_id = p_idea and evaluator_id = auth.uid() and coi_status = 'none' and submitted_at is null)
     or not ceda.has_staff_role('evaluator') then
    raise exception 'You have no open assignment for this idea' using errcode = '42501';
  end if;
  if (select stage_key from ceda.ideas where id = p_idea) <> 'evaluation' then raise exception 'This idea is not in evaluation'; end if;
  select count(*) into v_missing from ceda.criteria c where c.active
    and not exists (select 1 from ceda.scores s where s.idea_id = p_idea and s.evaluator_id = auth.uid() and s.criterion_key = c.key);
  if v_missing > 0 then raise exception 'Score every criterion before you submit'; end if;
  update ceda.assignments set submitted_at = now(), overall_comment = p_overall where idea_id = p_idea and evaluator_id = auth.uid();
end $$;

-- Weighted totals per evaluator and the spread per criterion (committee view).
create or replace function ceda.idea_scorecard(p_idea uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_res jsonb;
begin
  if not (ceda.has_staff_role('committee') or ceda.has_staff_role('admin')
          or exists (select 1 from ceda.assignments where idea_id = p_idea and evaluator_id = auth.uid() and submitted_at is not null)) then
    raise exception 'Scores are visible after you submit your own' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'criteria', (select jsonb_agg(jsonb_build_object(
        'key', c.key, 'label', c.label, 'weight', c.weight,
        'scores', (select coalesce(jsonb_agg(jsonb_build_object('evaluator', a.evaluator_id, 'score', s.score, 'comment', s.comment) order by a.created_at), '[]')
                   from ceda.assignments a join ceda.scores s on s.idea_id = a.idea_id and s.evaluator_id = a.evaluator_id and s.criterion_key = c.key
                   where a.idea_id = p_idea and a.submitted_at is not null),
        'spread', (select max(s.score) - min(s.score) from ceda.assignments a
                   join ceda.scores s on s.idea_id = a.idea_id and s.evaluator_id = a.evaluator_id and s.criterion_key = c.key
                   where a.idea_id = p_idea and a.submitted_at is not null)
      ) order by c.position) from ceda.criteria c where c.active),
    'evaluators', (select coalesce(jsonb_agg(jsonb_build_object(
        'evaluator', a.evaluator_id,
        'name', p.full_name,
        'submitted_at', a.submitted_at,
        'coi_status', a.coi_status,
        'overall_comment', a.overall_comment,
        'weighted_total', (select round(sum(s.score * c.weight) / nullif(sum(c.weight), 0) * 20, 1)
                           from ceda.scores s join ceda.criteria c on c.key = s.criterion_key and c.active
                           where s.idea_id = a.idea_id and s.evaluator_id = a.evaluator_id)
      ) order by a.created_at), '[]') from ceda.assignments a join ceda.profiles p on p.id = a.evaluator_id where a.idea_id = p_idea),
    'weighted_mean', (select round(avg(t.total), 1) from (
        select sum(s.score * c.weight) / nullif(sum(c.weight), 0) * 20 as total
        from ceda.assignments a join ceda.scores s on s.idea_id = a.idea_id and s.evaluator_id = a.evaluator_id
        join ceda.criteria c on c.key = s.criterion_key and c.active
        where a.idea_id = p_idea and a.submitted_at is not null group by a.evaluator_id) t)
  ) into v_res;
  return v_res;
end $$;

-- ---------------------------------------------------------------------------
-- Committee decision
-- ---------------------------------------------------------------------------
create or replace function ceda.record_decision(
  p_idea uuid, p_outcome text, p_rationale text, p_reasons text[] default '{}',
  p_next_step text default null, p_public_source text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v ceda.ideas; v_dec uuid;
begin
  if not ceda.has_staff_role('committee') then raise exception 'Only committee members decide' using errcode = '42501'; end if;
  select * into v from ceda.ideas where id = p_idea for update;
  if p_outcome = 'more_info' then
    if v.stage_key not in ('evaluation','adjudication') then raise exception 'Ask for more information during evaluation or adjudication'; end if;
    if v.info_loops >= 2 then raise exception 'This idea has used both feedback rounds. Approve or decline it.'; end if;
  elsif v.stage_key <> 'adjudication' then
    raise exception 'Decisions are made at adjudication';
  end if;
  if p_outcome = 'decline' then
    if coalesce(array_length(p_reasons, 1), 0) = 0 then raise exception 'Choose at least one decline reason'; end if;
    if exists (select 1 from ceda.decline_reasons where code = any(p_reasons) and needs_public_source)
       and coalesce(trim(p_public_source), '') = '' then
      raise exception 'This reason needs a public source (website, registry or market visit). Never refer to other submissions.';
    end if;
  end if;

  insert into ceda.decisions(idea_id, outcome, rationale, suggested_next_step, public_source, decided_by)
  values (p_idea, p_outcome, p_rationale,
          coalesce(p_next_step, (select string_agg(suggested_next_step, ' ') from ceda.decline_reasons where code = any(p_reasons))),
          p_public_source, auth.uid())
  returning id into v_dec;
  insert into ceda.decision_reasons(decision_id, reason_code) select v_dec, unnest(p_reasons) where p_outcome = 'decline';

  if p_outcome = 'approve' then
    perform ceda._move_stage(p_idea, 'approved', 'Approved by the committee');
    perform ceda.recommend_pathway(p_idea);
  elsif p_outcome = 'decline' then
    perform ceda._move_stage(p_idea, 'declined', 'Declined by the committee');
  else
    update ceda.ideas set info_loops = info_loops + 1, return_stage = v.stage_key where id = p_idea;
    insert into ceda.idea_messages(idea_id, author_id, from_ceda, kind, body) values (p_idea, auth.uid(), true, 'info_request', p_rationale);
    perform ceda._move_stage(p_idea, 'feedback', 'More information requested');
  end if;
  return v_dec;
end $$;

-- ---------------------------------------------------------------------------
-- Pathway engine (rules-based, explainable, admin-editable)
-- ---------------------------------------------------------------------------
create or replace function ceda._rule_matches(p_rule ceda.pathway_rules, p_idea ceda.ideas)
returns boolean language plpgsql stable set search_path = '' as $$
declare c jsonb := p_rule.conditions; v_priority text;
begin
  if p_rule.track_key is not null and p_rule.track_key <> p_idea.track_key then return false; end if;
  if c ? 'is_business' and coalesce(p_idea.is_business, true) <> (c ->> 'is_business')::boolean then return false; end if;
  if c ? 'needs_finance' and (coalesce(p_idea.funding_needed, 0) > 0) <> (c ->> 'needs_finance')::boolean then return false; end if;
  if c ? 'business_stage' and not (coalesce(p_idea.business_stage, '') = any (array(select jsonb_array_elements_text(c -> 'business_stage')))) then return false; end if;
  if c ? 'funding_min' and coalesce(p_idea.funding_needed, 0) <= (c ->> 'funding_min')::numeric then return false; end if;
  if c ? 'funding_max' and coalesce(p_idea.funding_needed, 0) > (c ->> 'funding_max')::numeric then return false; end if;
  if c ? 'collateral_shortfall' and p_idea.collateral_shortfall <> (c ->> 'collateral_shortfall')::boolean then return false; end if;
  if c ? 'wants_equity' and p_idea.wants_equity <> (c ->> 'wants_equity')::boolean then return false; end if;
  if c ? 'challenge_priority' then
    select priority_link into v_priority from ceda.challenges where id = p_idea.challenge_id;
    if coalesce(v_priority, '') <> c ->> 'challenge_priority' then return false; end if;
  end if;
  return true;
end $$;

create or replace function ceda.recommend_pathway(p_idea uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v ceda.ideas; r ceda.pathway_rules;
  v_primary ceda.pathway_rules; v_added jsonb := '[]'; v_ids uuid[] := '{}'; v_expl jsonb := '[]';
begin
  if not (ceda.has_staff_role('committee') or ceda.has_staff_role('admin')) then
    raise exception 'Committee or admin only' using errcode = '42501';
  end if;
  select * into v from ceda.ideas where id = p_idea;
  for r in select * from ceda.pathway_rules where active order by priority loop
    if ceda._rule_matches(r, v) then
      if r.kind = 'primary' and v_primary.id is null then
        v_primary := r; v_ids := v_ids || r.id;
        v_expl := v_expl || jsonb_build_object('route', r.route_label, 'because', r.explanation);
      elsif r.kind = 'added' and jsonb_array_length(v_added) < 2 then
        v_added := v_added || jsonb_build_object('key', r.route_key, 'label', r.route_label);
        v_ids := v_ids || r.id;
        v_expl := v_expl || jsonb_build_object('route', r.route_label, 'because', r.explanation);
      end if;
    end if;
  end loop;
  if v_primary.id is null then
    raise exception 'No pathway rule matched. Add a fallback rule in Pathway rules.';
  end if;
  insert into ceda.pathways(idea_id, recommended_route, recommended_label, recommended_added, rule_ids, explanations)
  values (p_idea, v_primary.route_key, v_primary.route_label, v_added, v_ids, v_expl)
  on conflict (idea_id) do update set recommended_route = excluded.recommended_route, recommended_label = excluded.recommended_label,
    recommended_added = excluded.recommended_added, rule_ids = excluded.rule_ids, explanations = excluded.explanations;
  return jsonb_build_object('route', v_primary.route_label, 'added', v_added, 'explanations', v_expl);
end $$;

create or replace function ceda.confirm_pathway(p_idea uuid, p_route_key text, p_route_label text, p_added jsonb, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare p ceda.pathways; v ceda.ideas;
begin
  if not ceda.has_staff_role('committee') then raise exception 'Only committee members confirm pathways' using errcode = '42501'; end if;
  select * into p from ceda.pathways where idea_id = p_idea for update;
  if not found then raise exception 'No recommendation yet'; end if;
  if (p_route_key <> p.recommended_route or p_added <> p.recommended_added) and coalesce(trim(p_reason), '') = '' then
    raise exception 'Give a reason when you change the recommended route';
  end if;
  select * into v from ceda.ideas where id = p_idea;
  update ceda.pathways set confirmed_route = p_route_key, confirmed_label = p_route_label, confirmed_added = p_added,
    override_reason = nullif(trim(p_reason), ''), confirmed_by = auth.uid(), confirmed_at = now(),
    handoff_status = case when v.track_key = 'citizen' then 'summary_ready' else 'not_started' end,
    process_owner_id = case when v.track_key = 'staff' then (select process_owner_id from ceda.departments where id = v.department_id) end,
    handoff_payload = case when v.track_key = 'citizen' then jsonb_build_object(
      'schema', 'ceda-innovate/handoff/v1',
      'idea_ref', v.ref,
      'receipt', (select id from ceda.idea_receipts where idea_id = p_idea order by version_no desc limit 1),
      'title', v.title,
      'business_stage', v.business_stage,
      'citizen_ownership_pct', v.citizen_ownership_pct,
      'funding_needed_bwp', v.funding_needed,
      'route', jsonb_build_object('key', p_route_key, 'label', p_route_label, 'added', p_added),
      'note', 'Next step only. Final eligibility is decided through CEDA''s normal application process.') end
  where idea_id = p_idea;
  perform ceda._notify(v.owner_id, p_idea, 'pathway', 'Your next step is ready',
    'Open ' || v.ref || ' to see your recommended CEDA route.', '/portal/ideas/' || p_idea);
  if v.track_key = 'staff' then
    perform ceda._notify((select process_owner_id from ceda.departments where id = v.department_id), p_idea, 'pathway',
      'A staff idea needs a pilot: ' || v.ref, 'Accept it and choose a pilot branch.', '/staff/pilots/' || p_idea);
  end if;
end $$;

-- Innovator view of their pathway: confirmed fields only (never the recommendation or override reason).
create or replace function ceda.my_pathway(p_idea uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('route', p.confirmed_label, 'added', p.confirmed_added, 'handoff_status', p.handoff_status,
                            'handoff_payload', p.handoff_payload, 'pilot_branch', b.name, 'pilot_start', p.pilot_start)
  from ceda.pathways p join ceda.ideas i on i.id = p.idea_id left join ceda.branches b on b.id = p.pilot_branch_id
  where p.idea_id = p_idea and p.confirmed_at is not null
    and (i.owner_id = auth.uid() or (i.is_assisted and i.submitted_by = auth.uid()));
$$;

create or replace function ceda.mark_handed_off(p_idea uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update ceda.pathways p set handoff_status = 'handed_off' from ceda.ideas i
   where p.idea_id = i.id and i.id = p_idea and i.owner_id = auth.uid() and p.handoff_status = 'summary_ready';
  if not found then raise exception 'Nothing to confirm' using errcode = '42501'; end if;
end $$;

create or replace function ceda.start_pilot(p_idea uuid, p_branch uuid, p_start date, p_baseline text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not ceda._can_act(p_idea, 'process_owner') and not ceda.has_staff_role('admin') then
    raise exception 'Only the department''s process owner can start the pilot' using errcode = '42501';
  end if;
  update ceda.pathways set pilot_branch_id = p_branch, pilot_start = p_start, pilot_baseline = p_baseline,
         process_owner_id = coalesce(process_owner_id, auth.uid())
   where idea_id = p_idea and confirmed_at is not null;
  if not found then raise exception 'Confirm the pathway first'; end if;
  perform ceda._move_stage(p_idea, 'piloting', 'Pilot started');
end $$;

-- ---------------------------------------------------------------------------
-- Decline review (appeal)
-- ---------------------------------------------------------------------------
create or replace function ceda.request_appeal(p_idea uuid, p_grounds_type text, p_grounds text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare d ceda.decisions; v_reviewer uuid; v_id uuid;
begin
  if not exists (select 1 from ceda.ideas where id = p_idea and owner_id = auth.uid() and stage_key = 'declined') then
    raise exception 'You can request a review of your own declined idea' using errcode = '42501';
  end if;
  select * into d from ceda.decisions where idea_id = p_idea and outcome = 'decline' order by created_at desc limit 1;
  if now() > d.created_at + interval '30 days' then raise exception 'The 30-day review window has closed'; end if;
  -- reviewer: a committee member who did not make the decision (least loaded first)
  select ur.user_id into v_reviewer from ceda.user_roles ur
   where ur.role_key = 'committee' and ur.user_id <> d.decided_by
   order by (select count(*) from ceda.appeals a where a.reviewer_id = ur.user_id and a.outcome is null), ur.user_id limit 1;
  insert into ceda.appeals(decision_id, idea_id, requested_by, grounds_type, grounds_text, deadline_at, reviewer_id)
  values (d.id, p_idea, auth.uid(), p_grounds_type, p_grounds, d.created_at + interval '30 days', v_reviewer)
  returning id into v_id;
  perform ceda._move_stage(p_idea, 'under_review', 'Review requested');
  perform ceda._notify(v_reviewer, p_idea, 'appeal', 'A decline review is assigned to you', 'Target turnaround: 14 days.', '/staff/reviews/' || v_id);
  return v_id;
end $$;

create or replace function ceda.decide_appeal(p_appeal uuid, p_outcome text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare a ceda.appeals;
begin
  select * into a from ceda.appeals where id = p_appeal for update;
  if not ceda.has_staff_role('committee') or a.reviewer_id is distinct from auth.uid()
     or auth.uid() = (select decided_by from ceda.decisions where id = a.decision_id) then
    raise exception 'Only the assigned reviewer, who was not part of the decision, can decide' using errcode = '42501';
  end if;
  if a.outcome is not null then raise exception 'Already decided'; end if;
  update ceda.appeals set outcome = p_outcome, outcome_reason = p_reason, decided_at = now() where id = p_appeal;
  perform ceda._move_stage(a.idea_id,
    case p_outcome when 'upheld' then 'declined' when 'overturned' then 'adjudication' else 'evaluation' end,
    'Review outcome: ' || p_outcome);
end $$;

-- ---------------------------------------------------------------------------
-- Branch-assisted consent
-- ---------------------------------------------------------------------------
create or replace function ceda.start_assisted_consent(p_idea uuid, p_name text, p_email text, p_ai_consent boolean, p_branch uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text := lpad((floor(random() * 1000000))::int::text, 6, '0');
begin
  if not ceda.has_staff_role('branch_officer') or not exists (
       select 1 from ceda.ideas where id = p_idea and is_assisted and submitted_by = auth.uid() and stage_key = 'draft') then
    raise exception 'Only the assisting officer can record consent' using errcode = '42501';
  end if;
  insert into ceda.assisted_consents(idea_id, citizen_name, citizen_email, officer_id, branch_id, method, consent_text_version,
                                       ai_consent, otp_hash, otp_expires_at)
  values (p_idea, p_name, lower(trim(p_email)), auth.uid(), p_branch, 'email_otp', 'assisted-v1', p_ai_consent,
          encode(extensions.digest(v_code, 'sha256'), 'hex'), now() + interval '15 minutes')
  on conflict (idea_id) do update set citizen_name = excluded.citizen_name, citizen_email = excluded.citizen_email,
    ai_consent = excluded.ai_consent, otp_hash = excluded.otp_hash, otp_expires_at = excluded.otp_expires_at, otp_verified_at = null;
  update ceda.ideas set ai_opt_in = p_ai_consent where id = p_idea;
  insert into ceda.email_outbox(to_email, template, payload)
  values (lower(trim(p_email)), 'assisted_consent_code', jsonb_build_object('code', v_code, 'name', p_name));
  return 'sent';
end $$;

create or replace function ceda.verify_assisted_consent(p_idea uuid, p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update ceda.assisted_consents set otp_verified_at = now(), otp_hash = null
   where idea_id = p_idea and officer_id = auth.uid() and otp_expires_at > now()
     and otp_hash = encode(extensions.digest(trim(p_code), 'sha256'), 'hex');
  if not found then
    perform ceda.log_event('assisted_consent_code_failed', p_idea);
    return false;
  end if;
  return true;
end $$;

-- After submit, the officer sends a claim invite. Returns a one-time token for the email link.
create or replace function ceda.issue_claim_token(p_idea uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := encode(extensions.gen_random_bytes(24), 'hex'); v_email text;
begin
  update ceda.assisted_consents set claim_token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex')
   where idea_id = p_idea and officer_id = auth.uid() and claimed_at is null returning citizen_email into v_email;
  if not found then raise exception 'Nothing to claim' using errcode = '42501'; end if;
  insert into ceda.email_outbox(to_email, template, payload)
  values (v_email, 'assisted_claim', jsonb_build_object('token', v_token, 'ref', (select ref from ceda.ideas where id = p_idea)));
  return v_token;
end $$;

create or replace function ceda.claim_assisted_idea(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c ceda.assisted_consents; v_email text;
begin
  select email into v_email from ceda.profiles where id = auth.uid();
  select * into c from ceda.assisted_consents
   where claim_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and claimed_at is null and withdrawn_at is null;
  if not found then raise exception 'This invite link is not valid or was already used'; end if;
  if lower(v_email) <> c.citizen_email then raise exception 'Sign in with the email address the branch used'; end if;
  update ceda.assisted_consents set claimed_by_user_id = auth.uid(), claimed_at = now(), claim_token_hash = null where id = c.id;
  update ceda.ideas set owner_id = auth.uid() where id = c.idea_id;
  return c.idea_id;
end $$;

-- ---------------------------------------------------------------------------
-- Similar ideas (inside the database; no data leaves). Section 6 visibility rule.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Live chat
-- ---------------------------------------------------------------------------
create or replace function ceda.chat_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Africa/Gaborone';
  v_bh ceda.business_hours;
  v_holiday text;
  v_always boolean := coalesce((select (value)::boolean from ceda.app_settings where key = 'chat_always_open'), false);
  v_capacity int; v_queue int; v_reason text; v_open boolean;
begin
  select * into v_bh from ceda.business_hours where dow = extract(dow from v_now)::int;
  select name into v_holiday from ceda.holidays where day = v_now::date;
  if v_always then v_open := true; v_reason := 'open';
  elsif v_holiday is not null then v_open := false; v_reason := 'holiday';
  elsif v_bh.opens is null then v_open := false; v_reason := 'non_working_day';
  elsif v_now::time < v_bh.opens or v_now::time >= v_bh.closes then v_open := false; v_reason := 'after_hours';
  else v_open := true; v_reason := 'open'; end if;

  select coalesce(sum(greatest(a.max_concurrent - (select count(*) from ceda.conversations c where c.agent_id = a.user_id and c.status = 'active'), 0)), 0)
    into v_capacity from ceda.chat_agents a where a.is_online and a.last_seen_at > now() - interval '2 minutes';
  select count(*) into v_queue from ceda.conversations where status = 'queued';

  return jsonb_build_object(
    'open', v_open, 'reason', v_reason, 'holiday', v_holiday,
    'busy', v_open and v_capacity <= v_queue,
    'agents_online', (select count(*) from ceda.chat_agents where is_online and last_seen_at > now() - interval '2 minutes'),
    'queue_length', v_queue,
    'hours', 'Monday to Friday, 09:00 to 16:00 (Gaborone time), except public holidays',
    'local_time', to_char(v_now, 'Dy DD Mon HH24:MI'));
end $$;

create or replace function ceda.queue_position(p_conversation uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int + 1 from ceda.conversations q, ceda.conversations me
  where me.id = p_conversation and me.visitor_id = auth.uid() and q.status = 'queued' and q.opened_at < me.opened_at;
$$;

create or replace function ceda.accept_conversation(p_conversation uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_active int; v_max int;
begin
  if not ceda.has_staff_role('chat_agent') then raise exception 'Chat agents only' using errcode = '42501'; end if;
  select max_concurrent into v_max from ceda.chat_agents where user_id = auth.uid();
  select count(*) into v_active from ceda.conversations where agent_id = auth.uid() and status = 'active';
  if v_active >= coalesce(v_max, 3) then raise exception 'You are at your limit of % chats', coalesce(v_max, 3); end if;
  update ceda.conversations set status = 'active', agent_id = auth.uid(), accepted_at = now()
   where id = p_conversation and status = 'queued';
  if not found then raise exception 'Another agent has already taken this chat'; end if;
  insert into ceda.chat_messages(conversation_id, sender_kind, body)
  values (p_conversation, 'system', (select coalesce(nullif(full_name, ''), 'A CEDA consultant') from ceda.profiles where id = auth.uid()) || ' has joined the chat.');
end $$;

create or replace function ceda.agent_heartbeat(p_online boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not ceda.has_staff_role('chat_agent') then raise exception 'Chat agents only' using errcode = '42501'; end if;
  insert into ceda.chat_agents(user_id, is_online, last_seen_at) values (auth.uid(), p_online, now())
  on conflict (user_id) do update set is_online = p_online, last_seen_at = now();
end $$;

-- ---------------------------------------------------------------------------
-- Public aggregate dashboard (groups under 5 are hidden)
-- ---------------------------------------------------------------------------
create or replace function ceda.public_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  with base as (
    select i.track_key, s.public_label, i.stage_key from ceda.ideas i join ceda.stages s on s.key = i.stage_key
    where i.stage_key not in ('draft')
  ), by_track as (
    select track_key, count(*) n from base group by track_key
  ), by_stage as (
    select track_key, public_label, count(*) n from base group by track_key, public_label
  )
  select jsonb_build_object(
    'total', (select case when count(*) < 5 then null else count(*) end from base),
    'tracks', (select coalesce(jsonb_object_agg(t.key, jsonb_build_object(
        'label', t.label,
        'total', (select case when n < 5 then null else n end from by_track where track_key = t.key),
        'stages', (select coalesce(jsonb_object_agg(public_label, case when n < 5 then null else n end), '{}') from by_stage where track_key = t.key)
      )), '{}') from ceda.tracks t),
    'open_challenges', (select count(*) from ceda.challenges where status = 'published' and closes_at > now()),
    'awarded', (select count(*) from ceda.ideas where published_award),
    'median_days_to_decision', (select round((percentile_cont(0.5) within group (order by extract(epoch from d.created_at - i.submitted_at) / 86400))::numeric, 0)
                                from ceda.decisions d join ceda.ideas i on i.id = d.idea_id where d.outcome in ('approve','decline')),
    'suppressed_below', 5,
    'generated_at', now()
  ) into v;
  return v;
end $$;

-- Public awards wall (consented only)
create or replace function ceda.awards_wall()
returns table(ref text, title text, summary text, track_key text, awarded_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.ref, i.title, i.summary, i.track_key,
         (select max(h.created_at) from ceda.stage_history h where h.idea_id = i.id and h.to_stage = 'awarded')
  from ceda.ideas i where i.published_award and i.award_consent and i.stage_key = 'awarded'
  order by 5 desc;
$$;
