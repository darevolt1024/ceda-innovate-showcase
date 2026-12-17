-- CEDA Innovate: let a chat agent close a "leave a message" ticket.
--
-- Tickets are conversations with status 'ticket' and no agent. The "visitor closes or rates"
-- update policy only lets the visitor or the assigned agent change a conversation, so an
-- agent could not mark a ticket resolved. This function does exactly that one change.
-- Additive and idempotent.
create or replace function ceda.resolve_ticket(p_conversation uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not ceda.has_staff_role('chat_agent') then
    raise exception 'Chat agents only' using errcode = '42501';
  end if;
  update ceda.conversations
     set status = 'closed', agent_id = auth.uid(), closed_at = now()
   where id = p_conversation and status = 'ticket';
  if not found then raise exception 'This message has already been resolved'; end if;
end $$;

revoke execute on function ceda.resolve_ticket(uuid) from public, anon;
grant execute on function ceda.resolve_ticket(uuid) to authenticated;
