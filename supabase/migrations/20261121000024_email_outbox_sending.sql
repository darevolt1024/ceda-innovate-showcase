-- Emails are now sent straight after the action that queues them, as well as by the daily cron.
-- A worker marks a row 'sending' before it sends, so two runs never send the same email.
alter table ceda.email_outbox drop constraint if exists email_outbox_status_check;
alter table ceda.email_outbox add constraint email_outbox_status_check
  check (status in ('queued','sending','sent','failed','skipped'));
