-- Radar — changer d'admin principal
-- À exécuter UNE fois dans Supabase → SQL Editor → New query → coller → Run.
-- (Nécessite que supabase-admin.sql ait déjà été exécuté.)
--
-- Seul l'admin principal actuel peut passer la main. Le nouveau devient admin principal,
-- l'ancien reste admin (il garde l'accès aux fiches de l'équipe). Il n'y a toujours qu'un seul admin principal.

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
