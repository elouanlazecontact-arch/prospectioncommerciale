-- Radar — suppression de comptes par un admin
-- À exécuter UNE fois dans Supabase → SQL Editor → New query → coller → Run.
-- (Nécessite que supabase-admin.sql ait déjà été exécuté.)
--
-- Règles :
--   • seul un admin peut supprimer un compte ;
--   • personne ne peut supprimer son propre compte ni celui de l'admin principal ;
--   • un admin ne peut supprimer qu'un commercial ; seul l'admin principal peut supprimer un admin ;
--   • garder_fiches = true : les fiches du compte sont transférées à l'admin avant la suppression ;
--     garder_fiches = false : les fiches sont supprimées avec le compte.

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
