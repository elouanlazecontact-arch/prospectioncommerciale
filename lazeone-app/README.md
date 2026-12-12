# LazeOne — plateforme (Next.js)

Site vitrine + espace client multi-entreprises : connexion, écran **Super-admin** (entreprises, modules, super-admins) et écran **Équipe** pour l'administrateur de chaque entreprise.

## Mise en ligne (Vercel + Supabase)
1. Nouveau projet Supabase → SQL Editor → exécuter `supabase/schema.sql`.
2. Supabase → Authentication → URL Configuration : Site URL = l'adresse Vercel ; ajouter `https://<adresse>/connexion` aux Redirect URLs.
3. Vercel → New Project → ce dépôt, **Root Directory = `lazeone-app`**.
4. Variables d'environnement Vercel : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret, serveur seulement), `NEXT_PUBLIC_SITE_URL`.
5. Créer son compte sur `/connexion` avec elouanlaze.contact@gmail.com : il devient super-admin automatiquement.

Sans variables Supabase, l'application tourne en **mode démonstration** (données fictives dans le navigateur).

## Développement
`npm install` puis `npm run dev`.
