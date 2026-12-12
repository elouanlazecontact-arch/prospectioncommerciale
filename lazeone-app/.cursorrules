# Règles permanentes du projet LazeOne (à lire avant toute modification)

Contexte : SaaS B2B multi-entreprises (Next.js App Router + TypeScript + Supabase). Rôles : super-admin LazeOne, administrateur d'entreprise (admin), membre.

Sécurité — jamais négociable :
1. Toute table a le Row Level Security (RLS) activé, avec des politiques basées sur company_id et les fonctions is_super_admin(), is_member(), is_company_admin(). Aucune nouvelle table sans RLS.
2. Toute donnée métier (clients, devis, réservations…) porte un company_id. Une entreprise A ne doit jamais lire ni écrire les données d'une entreprise B.
3. Inscriptions fermées : un compte ne peut être créé que pour une adresse sur liste blanche (invitation en cours, staff_whitelist ou fondateur). Le déclencheur handle_new_user le garantit : ne jamais l'affaiblir.
4. Connexion uniquement par code à 6 chiffres (OTP). Pas de mot de passe.
5. SUPABASE_SERVICE_ROLE_KEY : uniquement dans lib/server.ts et app/api/**. Jamais dans un fichier 'use client', jamais préfixée NEXT_PUBLIC_.
6. Chaque route app/api/** valide ses entrées avec Zod avant tout accès à la base, et vérifie l'utilisateur à partir de son jeton.
7. Les actions sensibles (invitation, rôle, retrait) passent par des fonctions SQL SECURITY DEFINER qui contrôlent les droits et écrivent dans audit_log.
8. Un administrateur ne peut ni se donner le rôle super-admin, ni ajouter des places, ni activer des modules, ni agir sur une autre entreprise.
9. Deux projets Supabase : développement (tests) et production (vrais clients). Ne jamais tester sur la production.
10. Données des outils : écriture uniquement via save_module_data (version + sauvegardes). Les messages entre l'outil (cadre) et la page sont vérifiés (même origine, même fenêtre, même outil).
11. Après toute modification du schéma : relancer les tests de sécurité (supabase/tests.sql) et vérifier qu'ils passent tous.

Style : interface en français, fond blanc, sobre (bleu nuit #0F172A, corail #F04E37), lisible sur mobile.
