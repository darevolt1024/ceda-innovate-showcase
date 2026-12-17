-- Build spec section 1: ideas left in "Feedback, action needed" for 30 days with no reply are withdrawn.
-- Run once a day by /api/cron/email with the service role. _move_stage records stage_history
-- (actor null = the system) and notifies the innovator, so the move is visible on their timeline.
create or replace function ceda.withdraw_stale_feedback()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from ceda.ideas
           where stage_key = 'feedback' and stage_entered_at < now() - interval '30 days'
           for update skip locked
  loop
    perform ceda._move_stage(r.id, 'withdrawn', 'Withdrawn automatically: no reply to CEDA''s question within 30 days');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function ceda.withdraw_stale_feedback() from public, anon, authenticated;
grant execute on function ceda.withdraw_stale_feedback() to service_role;
