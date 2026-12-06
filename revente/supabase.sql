-- À coller dans Supabase > SQL Editor > New query, puis "Run".
create table if not exists public.records (
  group_id   text   not null,
  id         text   not null,
  kind       text   not null,
  data       jsonb  not null,
  updated_at bigint not null,
  primary key (group_id, id)
);

alter table public.records enable row level security;

-- Accès par la clé "anon" ; la séparation se fait par le code du duo (group_id).
drop policy if exists "duo" on public.records;
create policy "duo" on public.records for all using (true) with check (true);

-- Mise à jour en temps réel entre les deux téléphones
alter publication supabase_realtime add table public.records;
