-- Radar — confidentialité de l'onglet « Recherche » (recherche d'emploi)
-- À exécuter UNE fois dans Supabase → SQL Editor → New query → coller → Run.
-- (Nécessite que supabase-admin.sql ait déjà été exécuté.)
--
-- Les fiches de la recherche d'emploi (espace « emploi ») ne sont lisibles et modifiables
-- QUE par leur propriétaire : les autres admins ne les voient pas, même avec l'accès « toute l'équipe ».
-- Les fiches de prospection restent visibles des admins comme avant.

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
