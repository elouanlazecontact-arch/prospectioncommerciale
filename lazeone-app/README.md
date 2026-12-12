# LazeOne — plateforme (Next.js + Supabase)

Site vitrine + espace client multi-entreprises : connexion par code à 6 chiffres (sans mot de passe, sur invitation uniquement), écran **Super-admin** (entreprises, modules, super-admins) et écran **Équipe** pour l'administrateur de chaque entreprise (invitations, rôles, accès, journal, export CSV).

Sans variables Supabase, l'application tourne en **mode démonstration** (données fictives, code 123456).

## Outils métiers (étape 4)
Les 4 outils (`public/modules/*.html`) tournent dans un cadre de la page `/espace/modules/[clé]`. Ils envoient leurs données à la page, qui les enregistre dans la table `module_data` (une ligne par entreprise et par outil) via la fonction `save_module_data` : contrôle d'accès, numéro de version (pas d'écrasement entre collègues), sauvegarde automatique au plus une fois par heure (72 conservées, restaurables par l'administrateur). Les fichiers sont générés par `scripts/build_modules.py` à partir des démos.

## Sécurité (résumé)
- RLS activé sur toutes les tables ; chaque donnée est rattachée à une entreprise.
- Inscriptions fermées : la base refuse la création d'un compte dont l'adresse n'est pas invitée (déclencheur `handle_new_user`).
- Connexion par code OTP envoyé par e-mail ; aucune adresse autorisée n'est révélée.
- `SUPABASE_SERVICE_ROLE_KEY` utilisée uniquement côté serveur (`lib/server.ts`, `app/api/**`), entrées validées avec Zod.
- Journal des accès + export CSV pour le RGPD. Règles permanentes : `.cursorrules` / `CLAUDE.md`. Tests : `supabase/tests.sql` (base de test uniquement).

## Mise en ligne
1. **Supabase** : créer deux projets, `lazeone-dev` (tests) et `lazeone-prod`, région Europe (Paris ou Francfort). Dans chacun, SQL Editor → exécuter `supabase/schema.sql`.
2. Supabase → Authentication :
   - désactiver « Allow new users to sign up » (inscriptions publiques fermées) ;
   - Email Templates → « Magic Link » : remplacer le lien par le code `{{ .Token }}` ;
   - URL Configuration : Site URL = adresse Vercel ; Redirect URLs = `https://<adresse>/connexion`.
3. **E-mails** : le service d'e-mail intégré de Supabase sert seulement aux tests (quelques e-mails par heure, adresses de l'équipe Supabase uniquement). Pour de vrais clients : SMTP personnalisé (ex. Resend), qui demande un nom de domaine vérifié (ex. lazeone.com).
4. **Vercel** : New Project → ce dépôt, Root Directory = `lazeone-app`. Variables : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `NEXT_PUBLIC_SITE_URL`.
5. Se connecter sur `/connexion` avec elouanlaze.contact@gmail.com : ce compte devient super-admin automatiquement.

## Développement
`npm install` puis `npm run dev`.
