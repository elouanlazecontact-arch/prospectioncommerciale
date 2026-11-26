-- Radar — rôle Admin (à exécuter une fois dans Supabase → SQL Editor → Run)
-- Un admin voit et peut modifier les fiches de toute l'équipe.
-- Seul l'admin principal (owner) peut nommer ou retirer des admins.

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  nom        text,
  updated_at timestamptz default now()
);

create table if not exists public.admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  role     text not null default 'admin' check (role in ('owner','admin')),
  added_at timestamptz default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid() and role = 'owner') $$;

alter table public.profiles enable row level security;
alter table public.admins   enable row level security;

drop policy if exists "profil lecture"  on public.profiles;
drop policy if exists "profil creation" on public.profiles;
drop policy if exists "profil maj"      on public.profiles;
create policy "profil lecture"  on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profil creation" on public.profiles for insert with check (id = auth.uid());
create policy "profil maj"      on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "admins lecture"   on public.admins;
drop policy if exists "admins ajout"     on public.admins;
drop policy if exists "admins retrait"   on public.admins;
create policy "admins lecture" on public.admins for select using (user_id = auth.uid() or public.is_admin());
create policy "admins ajout"   on public.admins for insert with check (public.is_owner() and role = 'admin');
create policy "admins retrait" on public.admins for delete using (public.is_owner() and role = 'admin');

-- Fiches : chacun les siennes, les admins toutes
drop policy if exists "lecture de mes fiches"      on public.prospects;
drop policy if exists "creation de mes fiches"     on public.prospects;
drop policy if exists "modification de mes fiches" on public.prospects;
drop policy if exists "suppression de mes fiches"  on public.prospects;
create policy "lecture de mes fiches" on public.prospects
  for select using (owner = auth.uid() or public.is_admin());
create policy "creation de mes fiches" on public.prospects
  for insert with check (owner = auth.uid() or public.is_admin());
create policy "modification de mes fiches" on public.prospects
  for update using (owner = auth.uid() or public.is_admin()) with check (owner = auth.uid() or public.is_admin());
create policy "suppression de mes fiches" on public.prospects
  for delete using (owner = auth.uid() or public.is_admin());

-- Profils des comptes déjà créés
insert into public.profiles (id, email)
  select id, email from auth.users on conflict (id) do nothing;

-- Admin principal : Elouan (seulement s'il n'y a encore aucun admin principal,
-- pour ne pas annuler un changement d'admin principal fait depuis l'appli)
insert into public.admins (user_id, role)
  select id, 'owner' from auth.users where lower(email) = 'elaze@data-links.fr'
    and not exists (select 1 from public.admins where role = 'owner')
  on conflict (user_id) do update set role = 'owner';


-- Suppression de comptes par un admin (voir aussi supabase-suppression-comptes.sql)
create or replace function public.admin_delete_user(cible uuid, garder_fiches boolean default true)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  role_cible text;
  nb integer := 0;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Réservé aux admins.';
  end if;
  if cible = auth.uid() then
    raise exception 'Tu ne peux pas supprimer ton propre compte.';
  end if;
  if not exists (select 1 from auth.users where id = cible) then
    raise exception 'Compte introuvable.';
  end if;

  select role into role_cible from public.admins where user_id = cible;
  if role_cible = 'owner' then
    raise exception 'Le compte de l''admin principal ne peut pas être supprimé.';
  end if;
  if role_cible = 'admin' and not public.is_owner() then
    raise exception 'Seul l''admin principal peut supprimer un autre admin.';
  end if;

  if garder_fiches then
    update public.prospects set owner = auth.uid(), updated_at = now() where owner = cible;
    get diagnostics nb = row_count;
  end if;

  -- Supprime le compte ; profil, droits admin et fiches restantes partent en cascade.
  delete from auth.users where id = cible;
  return nb;
end;
$$;

revoke all on function public.admin_delete_user(uuid, boolean) from public, anon;
grant execute on function public.admin_delete_user(uuid, boolean) to authenticated;


-- Changer d'admin principal (voir aussi supabase-changer-admin-principal.sql)
create or replace function public.admin_transfer_owner(cible uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_owner() then
    raise exception 'Seul l''admin principal peut passer la main.';
  end if;
  if cible = auth.uid() then
    raise exception 'Tu es déjà l''admin principal.';
  end if;
  if not exists (select 1 from auth.users where id = cible) then
    raise exception 'Compte introuvable.';
  end if;

  update public.admins set role = 'admin' where role = 'owner';
  insert into public.admins (user_id, role) values (cible, 'owner')
    on conflict (user_id) do update set role = 'owner', added_at = now();
end;
$$;

revoke all on function public.admin_transfer_owner(uuid) from public, anon;
grant execute on function public.admin_transfer_owner(uuid) to authenticated;


-- Confidentialité de la recherche d'emploi (voir aussi supabase-recherche-emploi.sql)
drop policy if exists "lecture de mes fiches"      on public.prospects;
drop policy if exists "creation de mes fiches"     on public.prospects;
drop policy if exists "modification de mes fiches" on public.prospects;
drop policy if exists "suppression de mes fiches"  on public.prospects;

create policy "lecture de mes fiches" on public.prospects
  for select using (owner = auth.uid() or (public.is_admin() and coalesce(data->>'ws', 'main') <> 'emploi'));
create policy "creation de mes fiches" on public.prospects
  for insert with check (owner = auth.uid() or (public.is_admin() and coalesce(data->>'ws', 'main') <> 'emploi'));
create policy "modification de mes fiches" on public.prospects
  for update using (owner = auth.uid() or (public.is_admin() and coalesce(data->>'ws', 'main') <> 'emploi'))
  with check (owner = auth.uid() or (public.is_admin() and coalesce(data->>'ws', 'main') <> 'emploi'));
create policy "suppression de mes fiches" on public.prospects
  for delete using (owner = auth.uid() or (public.is_admin() and coalesce(data->>'ws', 'main') <> 'emploi'));
