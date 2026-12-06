-- Revente Duo : à coller dans Supabase > SQL Editor > New query, puis "Run".
-- Peut être relancé sans risque.

-- 1. Table des données (une ligne par achat, apport, retrait, recherche…)
create table if not exists public.records (
  group_id   text   not null,
  id         text   not null,
  kind       text   not null,
  data       jsonb  not null,
  updated_at bigint not null,
  primary key (group_id, id)
);

-- 2. Accès : uniquement aux lignes du « code du duo » envoyé par l'app (pas de mot de passe)
create or replace function public.duo_code() returns text
language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-duo-code', '')
$$;

-- Les nouveaux projets Supabase ne donnent aucun droit par défaut : on autorise l'app,
-- les règles ci-dessous limitant ensuite l'accès aux lignes du code du duo.
grant select, insert, update, delete on public.records to anon;
grant execute on function public.duo_code() to anon;

alter table public.records enable row level security;
drop policy if exists "duo" on public.records;
create policy "duo" on public.records for all
  using (length(public.duo_code()) >= 8 and group_id = public.duo_code())
  with check (length(public.duo_code()) >= 8 and group_id = public.duo_code());

-- 3. Photos : dossier public (adresses impossibles à deviner), ajout seulement, pas de liste
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
on conflict (id) do nothing;

drop policy if exists "duo photos read" on storage.objects;
drop policy if exists "duo photos write" on storage.objects;
drop policy if exists "duo photos update" on storage.objects;
create policy "duo photos write" on storage.objects for insert with check (bucket_id = 'photos');
