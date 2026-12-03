-- Run this script once in the Supabase SQL Editor to enable private conversations
-- attached to service requests.
create table if not exists public.service_messages (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null references public.service_requests(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists service_messages_request_created_idx
  on public.service_messages (service_request_id, created_at);
create index if not exists service_messages_unread_idx
  on public.service_messages (sender_id, read_at)
  where read_at is null;

alter table public.service_messages enable row level security;

drop policy if exists "Request participants can read service messages" on public.service_messages;
create policy "Request participants can read service messages"
on public.service_messages for select to authenticated
using (
  exists (
    select 1 from public.service_requests request
    where request.id = service_request_id
      and ((select auth.uid()) = request.client_id or (select auth.uid()) = request.professional_id)
  )
);

drop policy if exists "Request participants can send service messages" on public.service_messages;
create policy "Request participants can send service messages"
on public.service_messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and char_length(btrim(body)) between 1 and 4000
  and exists (
    select 1 from public.service_requests request
    where request.id = service_request_id
      and ((select auth.uid()) = request.client_id or (select auth.uid()) = request.professional_id)
  )
);

grant select, insert on public.service_messages to authenticated;

create or replace function public.mark_service_messages_read(p_service_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.service_requests request
    where request.id = p_service_request_id
      and ((select auth.uid()) = request.client_id or (select auth.uid()) = request.professional_id)
  ) then
    raise exception 'Conversation not found' using errcode = '42501';
  end if;

  update public.service_messages message
  set read_at = now()
  where message.service_request_id = p_service_request_id
    and message.sender_id <> (select auth.uid())
    and message.read_at is null;
end;
$$;

revoke all on function public.mark_service_messages_read(uuid) from public, anon;
grant execute on function public.mark_service_messages_read(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'service_messages'
    ) then
    execute 'alter publication supabase_realtime add table public.service_messages';
  end if;
end;
$$;
