-- CEDA Innovate: row level security. Deny by default; every table has RLS on.
-- Staff checks use has_staff_role(), which also requires an MFA (aal2) session.

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'ceda' loop
    execute format('alter table ceda.%I enable row level security', t.tablename);
    execute format('alter table ceda.%I force row level security', t.tablename);
  end loop;
end $$;

-- Functions are called through PostgREST RPC; internal helpers are not callable by clients.
grant execute on all functions in schema ceda to authenticated, service_role;
revoke execute on all functions in schema ceda from public, anon;
grant execute on function ceda.public_stats(), ceda.awards_wall(), ceda.chat_status(), ceda.verify_receipt(text, text) to anon;
do $$
declare f text;
begin
  foreach f in array array['_move_stage(uuid,text,text)','_notify(uuid,uuid,text,text,text,text)','_issue_receipt(uuid,integer)',
                           '_canonical_payload(uuid,integer,timestamp with time zone)','_rule_matches(ceda.pathway_rules,ceda.ideas)',
                           'audit_row()','handle_new_user()','forbid_change()','guard_idea_stage()','touch_updated_at()']
  loop
    execute format('revoke execute on function ceda.%s from authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Public reference data: anyone can read
-- ---------------------------------------------------------------------------
create policy "read" on ceda.tracks for select using (true);
create policy "read" on ceda.stages for select using (true);
create policy "read" on ceda.criteria for select using (true);
create policy "read" on ceda.ceda_products for select using (true);
create policy "read" on ceda.regulators for select using (true);
create policy "read" on ceda.support_sla for select using (true);
create policy "read" on ceda.business_hours for select using (true);
create policy "read" on ceda.holidays for select using (true);
create policy "read" on ceda.roles for select using (true);
create policy "read" on ceda.kpis for select using (true);
create policy "read" on ceda.decline_reasons for select using (true);
create policy "read" on ceda.branches for select using (true);
create policy "read" on ceda.departments for select using (true);
create policy "read published" on ceda.faqs for select using (published or ceda.has_staff_role('admin'));
create policy "read published" on ceda.cms_pages for select using (published or ceda.has_staff_role('admin'));
create policy "read published" on ceda.challenges for select using (status <> 'draft' or ceda.has_staff_role('admin'));
create policy "read active" on ceda.form_fields for select to authenticated using (active or ceda.has_staff_role('admin'));
create policy "read active" on ceda.required_documents for select to authenticated using (active or ceda.has_staff_role('admin'));
create policy "read" on ceda.stage_transitions for select to authenticated using (true);
create policy "read" on ceda.app_settings for select using (key in ('chat_always_open','theme') or ceda.has_staff_role('admin'));
create policy "read" on ceda.ai_feature_flags for select to authenticated using (true);

-- Admin writes on configuration
do $$
declare t text;
begin
  foreach t in array array['tracks','criteria','ceda_products','regulators','support_sla','business_hours','holidays','kpis',
    'decline_reasons','branches','departments','faqs','cms_pages','challenges','form_fields','required_documents',
    'stage_transitions','app_settings','ai_feature_flags','pathway_rules']
  loop
    execute format('create policy "admin insert" on ceda.%I for insert to authenticated with check (ceda.has_staff_role(''admin''))', t);
    execute format('create policy "admin update" on ceda.%I for update to authenticated using (ceda.has_staff_role(''admin'')) with check (ceda.has_staff_role(''admin''))', t);
    execute format('create policy "admin delete" on ceda.%I for delete to authenticated using (ceda.has_staff_role(''admin''))', t);
  end loop;
end $$;

create policy "staff read" on ceda.pathway_rules for select to authenticated
  using (ceda.has_staff_role('admin') or ceda.has_staff_role('committee'));

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create policy "self read" on ceda.profiles for select to authenticated
  using (id = auth.uid() or ceda.has_staff_role('admin')
         or (ceda.has_staff_role('committee') and exists (select 1 from ceda.user_roles ur where ur.user_id = profiles.id and ur.role_key in ('evaluator','committee')))
         or (ceda.is_ceda_staff() and exists (select 1 from ceda.user_roles ur join ceda.roles r on r.key = ur.role_key where ur.user_id = profiles.id and r.is_staff_role)));
create policy "self update" on ceda.profiles for update to authenticated
  using (id = auth.uid() or ceda.has_staff_role('admin'))
  with check (id = auth.uid() or ceda.has_staff_role('admin'));
-- is_staff / department / staff_verified_at can only be changed by an admin
create or replace function ceda.guard_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') and not ceda.has_staff_role('admin') and (new.is_staff, new.staff_verified_at, new.department_id, new.branch_id)
       is distinct from (old.is_staff, old.staff_verified_at, old.department_id, old.branch_id) then
    raise exception 'Only an admin can change staff details' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on ceda.profiles for each row execute function ceda.guard_profile();

create policy "self read" on ceda.user_roles for select to authenticated using (user_id = auth.uid() or ceda.has_staff_role('admin'));
create policy "admin write" on ceda.user_roles for insert to authenticated with check (ceda.has_staff_role('admin'));
create policy "admin delete" on ceda.user_roles for delete to authenticated using (ceda.has_staff_role('admin') and user_id <> auth.uid());

-- ---------------------------------------------------------------------------
-- Ideas
-- ---------------------------------------------------------------------------
create policy "visible" on ceda.ideas for select to authenticated
  using (owner_id = auth.uid() or (is_assisted and submitted_by = auth.uid()) or ceda.can_view_idea(id));

create policy "create own draft" on ceda.ideas for insert to authenticated
  with check (
    stage_key = 'draft' and submitted_by = auth.uid() and current_version = 0
    and (
      (not is_assisted and owner_id = auth.uid()
        and (track_key = 'citizen' or (track_key = 'staff' and exists (select 1 from ceda.profiles p where p.id = auth.uid() and p.is_staff and p.staff_verified_at is not null))))
      or (is_assisted and owner_id is null and track_key = 'citizen' and ceda.has_staff_role('branch_officer'))
    ));

create policy "edit own draft or feedback" on ceda.ideas for update to authenticated
  using ((owner_id = auth.uid() or (is_assisted and submitted_by = auth.uid() and ceda.has_staff_role('branch_officer')))
         and stage_key in ('draft','feedback'))
  with check (stage_key in ('draft','feedback'));
create policy "admin edit" on ceda.ideas for update to authenticated
  using (ceda.has_staff_role('admin')) with check (ceda.has_staff_role('admin'));

create policy "delete own draft" on ceda.ideas for delete to authenticated
  using (owner_id = auth.uid() and stage_key = 'draft' and current_version = 0);

create policy "visible" on ceda.idea_versions for select to authenticated using (ceda.can_view_idea(idea_id));
create policy "visible" on ceda.idea_receipts for select to authenticated
  using (owner_id = auth.uid() or (ceda.can_view_idea(idea_id) and (ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
         or exists (select 1 from ceda.assignments a where a.idea_id = idea_receipts.idea_id and a.evaluator_id = auth.uid() and a.coi_status = 'none')
         or exists (select 1 from ceda.ideas i where i.id = idea_receipts.idea_id and i.is_assisted and i.submitted_by = auth.uid()))));
create policy "visible" on ceda.stage_history for select to authenticated using (ceda.can_view_idea(idea_id));

create policy "visible" on ceda.attachments for select to authenticated
  using (ceda.can_view_idea(idea_id) and (scan_status = 'clean' or uploaded_by = auth.uid() or ceda.has_staff_role('admin')));
create policy "upload to own draft" on ceda.attachments for insert to authenticated
  with check (uploaded_by = auth.uid() and scan_status = 'pending' and exists (
    select 1 from ceda.ideas i where i.id = idea_id and i.stage_key in ('draft','feedback')
      and (i.owner_id = auth.uid() or (i.is_assisted and i.submitted_by = auth.uid()))));
create policy "remove own pending" on ceda.attachments for delete to authenticated
  using (uploaded_by = auth.uid() and exists (select 1 from ceda.ideas i where i.id = idea_id and i.stage_key in ('draft','feedback')));

-- Secure thread: innovator and CEDA staff working on the idea (never branch officers or process owners for scores)
create policy "thread read" on ceda.idea_messages for select to authenticated
  using (exists (select 1 from ceda.ideas i where i.id = idea_id and i.owner_id = auth.uid())
         or ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
         or exists (select 1 from ceda.assignments a where a.idea_id = idea_messages.idea_id and a.evaluator_id = auth.uid() and a.coi_status = 'none'));
create policy "thread write" on ceda.idea_messages for insert to authenticated
  with check (author_id = auth.uid() and (
    (not from_ceda and kind <> 'info_request' and exists (select 1 from ceda.ideas i where i.id = idea_id and i.owner_id = auth.uid()))
    or (from_ceda and (ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
        or exists (select 1 from ceda.assignments a where a.idea_id = idea_messages.idea_id and a.evaluator_id = auth.uid() and a.coi_status = 'none')))));

-- ---------------------------------------------------------------------------
-- Evaluation
-- ---------------------------------------------------------------------------
create policy "own or oversight" on ceda.assignments for select to authenticated
  using ((evaluator_id = auth.uid() and ceda.has_staff_role('evaluator')) or ceda.has_staff_role('admin') or ceda.has_staff_role('committee'));

-- Evaluators write only their own scores, only after declaring no conflict, only before submitting.
create policy "own scores read" on ceda.scores for select to authenticated
  using ((evaluator_id = auth.uid() and ceda.has_staff_role('evaluator'))
         or ceda.has_staff_role('committee') or ceda.has_staff_role('admin')
         or exists (select 1 from ceda.assignments a where a.idea_id = scores.idea_id and a.evaluator_id = auth.uid() and a.submitted_at is not null));
create policy "own scores write" on ceda.scores for insert to authenticated
  with check (evaluator_id = auth.uid() and ceda.has_staff_role('evaluator') and exists (
    select 1 from ceda.assignments a join ceda.ideas i on i.id = a.idea_id
    where a.idea_id = scores.idea_id and a.evaluator_id = auth.uid() and a.coi_status = 'none' and a.submitted_at is null and i.stage_key = 'evaluation'));
create policy "own scores update" on ceda.scores for update to authenticated
  using (evaluator_id = auth.uid() and ceda.has_staff_role('evaluator') and exists (
    select 1 from ceda.assignments a where a.idea_id = scores.idea_id and a.evaluator_id = auth.uid() and a.submitted_at is null))
  with check (evaluator_id = auth.uid());

create policy "visible" on ceda.decisions for select to authenticated
  using (ceda.can_view_idea(idea_id));
create policy "visible" on ceda.decision_reasons for select to authenticated
  using (exists (select 1 from ceda.decisions d where d.id = decision_id and ceda.can_view_idea(d.idea_id)));
create policy "visible" on ceda.appeals for select to authenticated
  using (requested_by = auth.uid() or reviewer_id = auth.uid() or ceda.has_staff_role('admin') or ceda.has_staff_role('committee'));

-- Pathways: staff only. Innovators use my_pathway().
create policy "staff" on ceda.pathways for select to authenticated
  using (ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
         or (ceda.has_staff_role('process_owner') and ceda.can_view_idea(idea_id)));

-- Impact
create policy "visible" on ceda.impact_milestones for select to authenticated using (ceda.can_view_idea(idea_id));
create policy "record" on ceda.impact_milestones for insert to authenticated
  with check (recorded_by = auth.uid() and (ceda.has_staff_role('admin') or ceda._can_act(idea_id, 'process_owner')));

-- Assisted consent: the officer and admins
create policy "officer" on ceda.assisted_consents for select to authenticated
  using (officer_id = auth.uid() or claimed_by_user_id = auth.uid() or ceda.has_staff_role('admin'));

-- ---------------------------------------------------------------------------
-- Notifications and alert subscriptions
-- ---------------------------------------------------------------------------
create policy "own" on ceda.notifications for select to authenticated using (user_id = auth.uid());
create policy "mark read" on ceda.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own" on ceda.subscriptions for select to authenticated using (user_id = auth.uid());
create policy "own update" on ceda.subscriptions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own insert" on ceda.subscriptions for insert to authenticated with check (user_id = auth.uid());
-- email_outbox: no client access at all (service role only)

-- ---------------------------------------------------------------------------
-- Chat (visitors may be anonymous Supabase users)
-- ---------------------------------------------------------------------------
create policy "visitor or agent" on ceda.conversations for select to authenticated
  using (visitor_id = auth.uid() or ceda.has_staff_role('chat_agent') or ceda.has_staff_role('admin'));
create policy "visitor opens" on ceda.conversations for insert to authenticated
  with check (visitor_id = auth.uid() and status in ('queued','ticket') and agent_id is null);
create policy "visitor closes or rates" on ceda.conversations for update to authenticated
  using (visitor_id = auth.uid() or agent_id = auth.uid())
  with check (visitor_id = auth.uid() or agent_id = auth.uid());

create policy "participants" on ceda.chat_messages for select to authenticated
  using (exists (select 1 from ceda.conversations c where c.id = conversation_id
                 and (c.visitor_id = auth.uid() or c.agent_id = auth.uid() or (ceda.has_staff_role('chat_agent') and c.status = 'queued') or ceda.has_staff_role('admin'))));
create policy "participants send" on ceda.chat_messages for insert to authenticated
  with check (sender_id = auth.uid() and exists (select 1 from ceda.conversations c where c.id = conversation_id and c.status in ('queued','active')
    and ((c.visitor_id = auth.uid() and sender_kind = 'visitor') or (c.agent_id = auth.uid() and sender_kind = 'agent'))));

create policy "agents" on ceda.chat_agents for select to authenticated using (ceda.has_staff_role('chat_agent') or ceda.has_staff_role('admin'));

-- ---------------------------------------------------------------------------
-- Data protection
-- ---------------------------------------------------------------------------
create policy "own" on ceda.consents for select to authenticated using (user_id = auth.uid() or ceda.has_staff_role('admin'));
create policy "own insert" on ceda.consents for insert to authenticated with check (user_id = auth.uid());
create policy "own" on ceda.dsr_requests for select to authenticated using (user_id = auth.uid() or ceda.has_staff_role('admin'));
create policy "own insert" on ceda.dsr_requests for insert to authenticated with check (user_id = auth.uid() and status = 'open');
create policy "admin close" on ceda.dsr_requests for update to authenticated using (ceda.has_staff_role('admin')) with check (ceda.has_staff_role('admin'));

-- ---------------------------------------------------------------------------
-- AI and audit
-- ---------------------------------------------------------------------------
create policy "admin" on ceda.ai_usage_log for select to authenticated using (ceda.has_staff_role('admin'));
create policy "assigned or oversight" on ceda.idea_ai_briefs for select to authenticated
  using (ceda.has_staff_role('admin') or ceda.has_staff_role('committee')
         or exists (select 1 from ceda.assignments a where a.idea_id = idea_ai_briefs.idea_id and a.evaluator_id = auth.uid() and a.coi_status = 'none'));
create policy "admin" on ceda.audit_log for select to authenticated using (ceda.has_staff_role('admin'));

-- ---------------------------------------------------------------------------
-- Realtime: notifications and chat
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table ceda.notifications, ceda.chat_messages, ceda.conversations, ceda.ideas;

-- ---------------------------------------------------------------------------
-- Storage: private buckets. Uploads land in quarantine; the scan route moves clean files.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values
  ('quarantine', 'quarantine', false, 10485760),
  ('attachments', 'attachments', false, 10485760)
on conflict (id) do nothing;

create policy "upload to own folder in quarantine" on storage.objects for insert to authenticated
  with check (bucket_id = 'quarantine' and (storage.foldername(name))[1] = auth.uid()::text);
-- reads of clean files happen through 60-second signed URLs created by the server after an RLS check
