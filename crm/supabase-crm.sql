-- ============================================================
-- LazeOne CRM — base de données (Supabase → SQL Editor → Run)
-- À exécuter une seule fois. Ré-exécutable sans danger.
-- Accès : seul le propriétaire (elouanlaze.contact@gmail.com) et
-- les personnes qu'il valide peuvent lire ou modifier le CRM.
-- ============================================================

-- 1. Membres du CRM (demandes d'accès + rôles)
create table if not exists public.crm_members (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  email        text,
  nom          text,
  role         text not null default 'membre' check (role in ('owner','admin','membre')),
  status       text not null default 'attente' check (status in ('attente','actif','refuse')),
  requested_at timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid
);
alter table public.crm_members enable row level security;

create or replace function public.crm_is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.crm_members where user_id = auth.uid() and status = 'actif') $$;

create or replace function public.crm_is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.crm_members where user_id = auth.uid() and status = 'actif' and role in ('owner','admin')) $$;

create or replace function public.crm_is_owner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.crm_members where user_id = auth.uid() and status = 'actif' and role = 'owner') $$;

drop policy if exists "crm membres lecture" on public.crm_members;
create policy "crm membres lecture" on public.crm_members
  for select using (user_id = auth.uid() or public.crm_is_admin());
-- Aucune écriture directe : tout passe par les fonctions ci-dessous.

-- Demande d'accès (appelée après la création du compte).
-- Le propriétaire est reconnu par son e-mail et devient « owner » automatiquement.
create or replace function public.crm_request_access(p_nom text) returns text
language plpgsql security definer set search_path = public as $$
declare v_email text; v_status text;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select email into v_email from auth.users where id = auth.uid();
  select status into v_status from public.crm_members where user_id = auth.uid();
  if v_status is not null then return v_status; end if;
  if lower(v_email) = 'elouanlaze.contact@gmail.com' then
    insert into public.crm_members(user_id,email,nom,role,status,decided_at)
    values (auth.uid(), v_email, left(coalesce(p_nom,''),120), 'owner', 'actif', now());
    return 'actif';
  end if;
  insert into public.crm_members(user_id,email,nom) values (auth.uid(), v_email, left(coalesce(p_nom,''),120));
  return 'attente';
end $$;
revoke all on function public.crm_request_access(text) from public, anon;
grant execute on function public.crm_request_access(text) to authenticated;

-- Valider / refuser / changer le rôle d'un membre.
-- Admins : valider ou refuser des membres. Seul le propriétaire nomme ou retire des admins.
create or replace function public.crm_set_member(p_user uuid, p_status text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare cible public.crm_members;
begin
  if not public.crm_is_admin() then raise exception 'Accès refusé'; end if;
  select * into cible from public.crm_members where user_id = p_user;
  if cible is null then raise exception 'Membre introuvable'; end if;
  if cible.role = 'owner' then raise exception 'Le propriétaire ne peut pas être modifié'; end if;
  if p_status not in ('attente','actif','refuse') or p_role not in ('admin','membre') then raise exception 'Valeur invalide'; end if;
  if (p_role = 'admin' or cible.role = 'admin') and not public.crm_is_owner() then
    raise exception 'Seul le propriétaire gère les admins';
  end if;
  update public.crm_members set status = p_status, role = p_role, decided_at = now(), decided_by = auth.uid()
  where user_id = p_user;
end $$;
revoke all on function public.crm_set_member(uuid,text,text) from public, anon;
grant execute on function public.crm_set_member(uuid,text,text) to authenticated;

-- Retirer complètement l'accès d'un membre (sa demande est supprimée).
create or replace function public.crm_remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cible public.crm_members;
begin
  select * into cible from public.crm_members where user_id = p_user;
  if cible is null then return; end if;
  if cible.role = 'owner' then raise exception 'Le propriétaire ne peut pas être retiré'; end if;
  if not (public.crm_is_owner() or (public.crm_is_admin() and cible.role = 'membre')) then raise exception 'Accès refusé'; end if;
  delete from public.crm_members where user_id = p_user;
end $$;
revoke all on function public.crm_remove_member(uuid) from public, anon;
grant execute on function public.crm_remove_member(uuid) to authenticated;

-- 2. Données du CRM (clients, opportunités, documents, tâches, activités, réglages)
create table if not exists public.crm_records (
  id          text primary key,
  kind        text not null check (kind in ('client','opp','doc','tache','act','set')),
  data        jsonb not null,
  created_by  uuid default auth.uid(),
  updated_by  uuid default auth.uid(),
  updated_at  timestamptz not null default now(),
  deleted     boolean not null default false
);
create index if not exists crm_records_kind on public.crm_records(kind, updated_at);
alter table public.crm_records enable row level security;

drop policy if exists "crm lecture" on public.crm_records;
drop policy if exists "crm ajout" on public.crm_records;
drop policy if exists "crm modif" on public.crm_records;
drop policy if exists "crm suppression" on public.crm_records;
create policy "crm lecture"     on public.crm_records for select using (public.crm_is_member());
create policy "crm ajout"       on public.crm_records for insert with check (public.crm_is_member());
create policy "crm modif"       on public.crm_records for update using (public.crm_is_member()) with check (public.crm_is_member());
create policy "crm suppression" on public.crm_records for delete using (public.crm_is_admin());

-- 3. Demandes envoyées depuis le formulaire du site vitrine
create table if not exists public.crm_leads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  nom         text not null check (char_length(nom) between 1 and 120),
  entreprise  text check (char_length(entreprise) <= 160),
  email       text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  tel         text check (char_length(tel) <= 40),
  outil       text check (char_length(outil) <= 80),
  message     text check (char_length(message) <= 3000),
  consent     boolean not null check (consent = true),
  source      text default 'site' check (char_length(source) <= 40),
  status      text not null default 'nouveau' check (status in ('nouveau','traite','spam')),
  client_id   text
);
alter table public.crm_leads enable row level security;

-- Le site peut seulement DÉPOSER une demande (jamais lire celles des autres).
grant insert on public.crm_leads to anon;
drop policy if exists "site depot" on public.crm_leads;
drop policy if exists "crm leads lecture" on public.crm_leads;
drop policy if exists "crm leads maj" on public.crm_leads;
drop policy if exists "crm leads suppression" on public.crm_leads;
create policy "site depot" on public.crm_leads for insert to anon, authenticated
  with check (status = 'nouveau' and client_id is null and consent = true);
create policy "crm leads lecture"     on public.crm_leads for select using (public.crm_is_member());
create policy "crm leads maj"         on public.crm_leads for update using (public.crm_is_member()) with check (public.crm_is_member());
create policy "crm leads suppression" on public.crm_leads for delete using (public.crm_is_admin());

-- Limite anti-abus : 5 demandes maximum par adresse e-mail et par heure.
create or replace function public.crm_leads_limite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.crm_leads where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Trop de demandes, réessayez plus tard';
  end if;
  return new;
end $$;
drop trigger if exists crm_leads_limite on public.crm_leads;
create trigger crm_leads_limite before insert on public.crm_leads for each row execute function public.crm_leads_limite();

-- 4. Mises à jour en direct entre les membres
do $$ begin alter publication supabase_realtime add table public.crm_records; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.crm_leads;   exception when duplicate_object then null; end $$;
