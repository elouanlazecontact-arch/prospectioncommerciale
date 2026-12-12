-- ============================================================
-- LazeOne — plateforme multi-entreprises
-- À exécuter une fois dans le NOUVEAU projet Supabase (SQL Editor → Run).
-- Ré-exécutable sans danger.
--
-- Rôles :
--   super-admin  : l'équipe LazeOne (elouanlaze.contact@gmail.com au départ)
--   admin        : l'administrateur d'une entreprise cliente (gère son équipe)
--   membre       : un utilisateur d'une entreprise cliente
-- Chaque entreprise ne voit que ses propres données (sécurité au niveau des lignes).
-- ============================================================

-- 1. Profils (un par compte)
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  full_name     text not null default '',
  is_super_admin boolean not null default false,
  created_at    timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- 2. Catalogue des modules
create table if not exists public.modules (
  key           text primary key check (key ~ '^[a-z0-9_-]{2,40}$'),
  name          text not null,
  description   text not null default '',
  price_monthly numeric(10,2) not null default 0 check (price_monthly >= 0),
  sort_order    int not null default 0,
  is_active     boolean not null default true
);
alter table public.modules enable row level security;
insert into public.modules(key,name,description,sort_order) values
  ('clients','Clients & facturation','Fichier clients, devis, factures, paiements, relances',1),
  ('prospection','Prospection','Pipeline, appels, rendez-vous, tournées terrain',2),
  ('reservations','Réservations','Agenda, réservation en ligne, rappels SMS, caisse',3),
  ('surmesure','Module sur mesure','Développé pour le métier du client (ex. suivi de chantiers)',4)
on conflict (key) do nothing;

-- 3. Entreprises clientes
create table if not exists public.companies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 160),
  siret         text not null default '' check (char_length(siret) <= 20),
  contact_email text not null default '' check (char_length(contact_email) <= 200),
  city          text not null default '' check (char_length(city) <= 120),
  sector        text not null default '' check (char_length(sector) <= 120),
  status        text not null default 'trial' check (status in ('trial','active','suspended')),
  seats         int  not null default 5 check (seats between 1 and 500),
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
alter table public.companies enable row level security;
-- coordonnées affichées sur les documents (factures, devis…)
alter table public.companies add column if not exists address     text not null default '' check (char_length(address) <= 200);
alter table public.companies add column if not exists postal_code text not null default '' check (char_length(postal_code) <= 10);
alter table public.companies add column if not exists phone       text not null default '' check (char_length(phone) <= 30);
-- notes internes LazeOne : table à part, invisible pour les clients
create table if not exists public.company_notes (
  company_id uuid primary key references public.companies(id) on delete cascade,
  notes      text not null default '' check (char_length(notes) <= 5000),
  updated_at timestamptz not null default now()
);
alter table public.company_notes enable row level security;

-- 4. Modules activés par entreprise
create table if not exists public.company_modules (
  company_id  uuid not null references public.companies(id) on delete cascade,
  module_key  text not null references public.modules(key) on delete cascade,
  enabled     boolean not null default true,
  updated_at  timestamptz not null default now(),
  primary key (company_id, module_key)
);
alter table public.company_modules enable row level security;

-- 5. Membres des entreprises
create table if not exists public.memberships (
  company_id  uuid not null references public.companies(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'member' check (role in ('admin','member')),
  status      text not null default 'active' check (status in ('active','disabled')),
  created_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);
alter table public.memberships enable row level security;

-- 6. Invitations en attente
create table if not exists public.invitations (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role        text not null default 'member' check (role in ('admin','member')),
  invited_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz
);
create unique index if not exists invitations_unique_pending on public.invitations(company_id, lower(email)) where accepted_at is null;
alter table public.invitations enable row level security;

-- 7. Journal d'activité (qui a fait quoi)
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  company_id  uuid references public.companies(id) on delete cascade,
  actor       uuid default auth.uid(),
  action      text not null,
  detail      text not null default '',
  created_at  timestamptz not null default now()
);
alter table public.audit_log enable row level security;

-- ---------- fonctions de contrôle d'accès ----------
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false) $$;

create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.memberships m join public.companies c on c.id = m.company_id
                  where m.company_id = cid and m.user_id = auth.uid() and m.status = 'active' and c.status <> 'suspended') $$;

create or replace function public.is_company_admin(cid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.memberships m join public.companies c on c.id = m.company_id
                  where m.company_id = cid and m.user_id = auth.uid() and m.status = 'active' and m.role = 'admin' and c.status <> 'suspended') $$;

-- ---------- règles d'accès ----------
drop policy if exists "profil lecture" on public.profiles;
drop policy if exists "profil maj" on public.profiles;
create policy "profil lecture" on public.profiles for select using (
  id = auth.uid() or public.is_super_admin()
  or exists (select 1 from public.memberships a join public.memberships b on a.company_id = b.company_id
             where a.user_id = auth.uid() and a.status = 'active' and b.user_id = profiles.id));
-- un utilisateur ne modifie que son nom (le drapeau super-admin est protégé par un déclencheur)
create policy "profil maj" on public.profiles for update using (id = auth.uid() or public.is_super_admin()) with check (id = auth.uid() or public.is_super_admin());

create or replace function public.protect_super_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_super_admin is distinct from old.is_super_admin and not public.is_super_admin() then
    raise exception 'Seul un super-admin peut modifier ce droit';
  end if;
  if new.id = auth.uid() and old.is_super_admin and not new.is_super_admin then
    raise exception 'Vous ne pouvez pas retirer votre propre accès super-admin';
  end if;
  new.email := old.email;
  return new;
end $$;
drop trigger if exists protect_super_flag on public.profiles;
create trigger protect_super_flag before update on public.profiles for each row execute function public.protect_super_flag();

drop policy if exists "modules lecture" on public.modules;
drop policy if exists "modules gestion" on public.modules;
create policy "modules lecture" on public.modules for select using (auth.uid() is not null);
create policy "modules gestion" on public.modules for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "entreprises lecture" on public.companies;
drop policy if exists "entreprises gestion" on public.companies;
create policy "entreprises lecture" on public.companies for select using (public.is_super_admin() or public.is_member(id)
  or exists (select 1 from public.memberships m where m.company_id = companies.id and m.user_id = auth.uid()));
create policy "entreprises gestion" on public.companies for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "modules entreprise lecture" on public.company_modules;
drop policy if exists "modules entreprise gestion" on public.company_modules;
create policy "modules entreprise lecture" on public.company_modules for select using (public.is_super_admin() or public.is_member(company_id));
create policy "modules entreprise gestion" on public.company_modules for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "membres lecture" on public.memberships;
create policy "membres lecture" on public.memberships for select using (public.is_super_admin() or public.is_member(company_id) or user_id = auth.uid());
-- Les écritures passent par les fonctions ci-dessous (contrôles : dernier admin, places, etc.).
drop policy if exists "membres super" on public.memberships;
create policy "membres super" on public.memberships for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "invitations lecture" on public.invitations;
drop policy if exists "invitations super" on public.invitations;
create policy "invitations lecture" on public.invitations for select using (public.is_super_admin() or public.is_company_admin(company_id)
  or lower(email) = lower((select email from public.profiles where id = auth.uid())));
create policy "invitations super" on public.invitations for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "journal lecture" on public.audit_log;
create policy "journal lecture" on public.audit_log for select using (public.is_super_admin() or public.is_company_admin(company_id));

-- ---------- création automatique du profil ----------
-- Liste blanche du personnel LazeOne (super-admins pas encore inscrits)
create table if not exists public.staff_whitelist (
  email text primary key check (email = lower(email)),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.staff_whitelist enable row level security;
drop policy if exists "personnel super" on public.staff_whitelist;
create policy "personnel super" on public.staff_whitelist for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Une adresse est autorisée si : c'est le fondateur, un membre du personnel LazeOne,
-- ou une personne invitée (invitation en cours) par une entreprise.
create or replace function public.email_allowed(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(p_email) = 'elouanlaze.contact@gmail.com'
      or exists (select 1 from public.staff_whitelist w where w.email = lower(p_email))
      or exists (select 1 from public.invitations i where lower(i.email) = lower(p_email) and i.accepted_at is null and i.expires_at > now())
$$;
revoke all on function public.email_allowed(text) from public, anon, authenticated;

-- Création d'un compte : refusée si l'adresse n'est pas sur la liste blanche (inscriptions fermées)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.email_allowed(new.email) then
    raise exception 'Adresse non autorisée : accès sur invitation uniquement';
  end if;
  insert into public.profiles(id, email, full_name, is_super_admin)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'full_name',''),
          lower(new.email) = 'elouanlaze.contact@gmail.com'
          or exists (select 1 from public.staff_whitelist w where w.email = lower(new.email)))
  on conflict (id) do nothing;
  delete from public.staff_whitelist where email = lower(new.email);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- comptes déjà existants
insert into public.profiles(id, email, full_name, is_super_admin)
select id, lower(email), coalesce(raw_user_meta_data->>'full_name',''), lower(email) = 'elouanlaze.contact@gmail.com' from auth.users
on conflict (id) do nothing;

-- ---------- actions « Équipe » ----------
create or replace function public.log_action(cid uuid, act text, det text) returns void
language sql security definer set search_path = public as
$$ insert into public.audit_log(company_id, action, detail) values (cid, act, left(coalesce(det,''),500)) $$;
revoke all on function public.log_action(uuid,text,text) from public, anon, authenticated;

-- Inviter quelqu'un (admin de l'entreprise ou super-admin)
create or replace function public.invite_member(cid uuid, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = public as $$
declare used int; cap int; inv uuid; existing uuid;
begin
  if not (public.is_super_admin() or public.is_company_admin(cid)) then raise exception 'Accès refusé'; end if;
  if p_role not in ('admin','member') then raise exception 'Rôle invalide'; end if;
  p_email := lower(trim(p_email));
  select id into existing from public.profiles where email = p_email;
  if existing is not null and exists (select 1 from public.memberships where company_id = cid and user_id = existing) then
    raise exception 'Cette personne fait déjà partie de l’équipe';
  end if;
  select seats into cap from public.companies where id = cid;
  select (select count(*) from public.memberships where company_id = cid and status = 'active')
       + (select count(*) from public.invitations where company_id = cid and accepted_at is null and expires_at > now()) into used;
  if used >= cap and not public.is_super_admin() then raise exception 'Nombre maximum d’utilisateurs atteint (%)', cap; end if;
  delete from public.invitations where company_id = cid and lower(email) = p_email and accepted_at is null;
  insert into public.invitations(company_id, email, role) values (cid, p_email, p_role) returning id into inv;
  perform public.log_action(cid, 'invitation', p_email || ' (' || p_role || ')');
  -- si la personne a déjà un compte, elle rejoint directement l'entreprise
  if existing is not null then
    insert into public.memberships(company_id, user_id, role) values (cid, existing, p_role) on conflict do nothing;
    update public.invitations set accepted_at = now() where id = inv;
  end if;
  return inv;
end $$;

-- Accepter les invitations qui correspondent à son e-mail (appelé à la connexion)
create or replace function public.accept_invitations() returns int
language plpgsql security definer set search_path = public as $$
declare me text; n int := 0; r record;
begin
  select email into me from public.profiles where id = auth.uid();
  if me is null then return 0; end if;
  for r in select * from public.invitations where lower(email) = me and accepted_at is null and expires_at > now() loop
    insert into public.memberships(company_id, user_id, role) values (r.company_id, auth.uid(), r.role) on conflict do nothing;
    update public.invitations set accepted_at = now() where id = r.id;
    perform public.log_action(r.company_id, 'arrivée', me);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Changer le rôle / activer / désactiver un membre
create or replace function public.update_member(cid uuid, uid uuid, p_role text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare admins int;
begin
  if not (public.is_super_admin() or public.is_company_admin(cid)) then raise exception 'Accès refusé'; end if;
  if p_role not in ('admin','member') or p_status not in ('active','disabled') then raise exception 'Valeur invalide'; end if;
  select count(*) into admins from public.memberships where company_id = cid and role = 'admin' and status = 'active' and user_id <> uid;
  if admins = 0 and (p_role <> 'admin' or p_status <> 'active') then raise exception 'L’entreprise doit garder au moins un administrateur actif'; end if;
  update public.memberships set role = p_role, status = p_status where company_id = cid and user_id = uid;
  perform public.log_action(cid, 'membre modifié', (select email from public.profiles where id = uid) || ' → ' || p_role || ', ' || p_status);
end $$;

-- Retirer un membre de l'entreprise
create or replace function public.remove_member(cid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare admins int;
begin
  if not (public.is_super_admin() or public.is_company_admin(cid)) then raise exception 'Accès refusé'; end if;
  select count(*) into admins from public.memberships where company_id = cid and role = 'admin' and status = 'active' and user_id <> uid;
  if admins = 0 then raise exception 'L’entreprise doit garder au moins un administrateur actif'; end if;
  perform public.log_action(cid, 'membre retiré', (select email from public.profiles where id = uid));
  delete from public.memberships where company_id = cid and user_id = uid;
end $$;

-- Annuler une invitation
create or replace function public.cancel_invitation(inv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select company_id into cid from public.invitations where id = inv;
  if cid is null then return; end if;
  if not (public.is_super_admin() or public.is_company_admin(cid)) then raise exception 'Accès refusé'; end if;
  delete from public.invitations where id = inv and accepted_at is null;
  perform public.log_action(cid, 'invitation annulée', '');
end $$;

revoke all on function public.invite_member(uuid,text,text) from public, anon;
revoke all on function public.accept_invitations() from public, anon;
revoke all on function public.update_member(uuid,uuid,text,text) from public, anon;
revoke all on function public.remove_member(uuid,uuid) from public, anon;
revoke all on function public.cancel_invitation(uuid) from public, anon;
grant execute on function public.invite_member(uuid,text,text) to authenticated;
grant execute on function public.accept_invitations() to authenticated;
grant execute on function public.update_member(uuid,uuid,text,text) to authenticated;
grant execute on function public.remove_member(uuid,uuid) to authenticated;
grant execute on function public.cancel_invitation(uuid) to authenticated;


-- =====================================================================
--  Données des outils (étape 4) : un dossier par entreprise et par module
-- =====================================================================
drop policy if exists "notes super" on public.company_notes;
create policy "notes super" on public.company_notes for all using (public.is_super_admin()) with check (public.is_super_admin());

create table if not exists public.module_data (
  company_id uuid not null references public.companies(id) on delete cascade,
  module_key text not null references public.modules(key) on update cascade,
  data       jsonb not null default '{}'::jsonb,
  version    int  not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (company_id, module_key)
);
alter table public.module_data enable row level security;

-- Sauvegardes automatiques (au plus une par heure, 72 conservées par outil)
create table if not exists public.module_backups (
  id         bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  module_key text not null,
  data       jsonb not null,
  version    int  not null,
  created_at timestamptz not null default now()
);
create index if not exists module_backups_idx on public.module_backups(company_id, module_key, created_at desc);
alter table public.module_backups enable row level security;

-- Peut utiliser l'outil : membre actif, entreprise non suspendue, module activé
create or replace function public.can_use_module(cid uuid, k text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member(cid)
     and exists (select 1 from public.company_modules cm where cm.company_id = cid and cm.module_key = k and cm.enabled)
$$;

drop policy if exists "donnees outil lecture" on public.module_data;
create policy "donnees outil lecture" on public.module_data for select using (public.can_use_module(company_id, module_key));
-- aucune écriture directe : uniquement via save_module_data (contrôle de version + sauvegardes)
drop policy if exists "sauvegardes admin" on public.module_backups;
create policy "sauvegardes admin" on public.module_backups for select
  using (public.is_company_admin(company_id) and public.can_use_module(company_id, module_key));

create or replace function public.save_module_data(cid uuid, k text, payload jsonb, expected int) returns int
language plpgsql security definer set search_path = public as $$
declare cur public.module_data; last_backup timestamptz;
begin
  if not public.can_use_module(cid, k) then raise exception 'Accès refusé'; end if;
  if jsonb_typeof(payload) <> 'object' then raise exception 'Données invalides'; end if;
  if pg_column_size(payload) > 8 * 1024 * 1024 then raise exception 'Données trop volumineuses (8 Mo maximum)'; end if;
  select * into cur from public.module_data where company_id = cid and module_key = k for update;
  if not found then
    if coalesce(expected, 0) <> 0 then raise exception 'conflit'; end if;
    insert into public.module_data(company_id, module_key, data, version, updated_by) values (cid, k, payload, 1, auth.uid());
    perform public.log_action(cid, 'outil initialisé', k);
    return 1;
  end if;
  if cur.version <> expected then raise exception 'conflit'; end if;
  select max(created_at) into last_backup from public.module_backups where company_id = cid and module_key = k;
  if last_backup is null or last_backup < now() - interval '1 hour' then
    insert into public.module_backups(company_id, module_key, data, version) values (cid, k, cur.data, cur.version);
    delete from public.module_backups where id in (
      select id from public.module_backups where company_id = cid and module_key = k order by created_at desc offset 72);
  end if;
  update public.module_data set data = payload, version = cur.version + 1, updated_at = now(), updated_by = auth.uid()
   where company_id = cid and module_key = k;
  return cur.version + 1;
end $$;

-- Restaurer une sauvegarde (administrateur de l'entreprise)
create or replace function public.restore_module_backup(backup_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare b public.module_backups; v int;
begin
  select * into b from public.module_backups where id = backup_id;
  if b.id is null or not (public.is_company_admin(b.company_id) and public.can_use_module(b.company_id, b.module_key)) then raise exception 'Accès refusé'; end if;
  select version into v from public.module_data where company_id = b.company_id and module_key = b.module_key;
  -- l'état actuel est toujours sauvegardé avant de restaurer
  insert into public.module_backups(company_id, module_key, data, version)
    select company_id, module_key, data, version from public.module_data where company_id = b.company_id and module_key = b.module_key;
  v := public.save_module_data(b.company_id, b.module_key, b.data, coalesce(v, 0));
  perform public.log_action(b.company_id, 'sauvegarde restaurée', b.module_key || ' · ' || to_char(b.created_at at time zone 'Europe/Paris', 'DD/MM/YYYY HH24:MI'));
  return v;
end $$;

revoke all on function public.save_module_data(uuid,text,jsonb,int) from public, anon;
revoke all on function public.restore_module_backup(bigint) from public, anon;
grant execute on function public.save_module_data(uuid,text,jsonb,int) to authenticated;
grant execute on function public.restore_module_backup(bigint) to authenticated;
