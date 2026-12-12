-- Tests de sécurité LazeOne — À LANCER UNIQUEMENT SUR UNE BASE DE TEST (jamais en production).
-- Chaque ligne « ATTENDU » indique le résultat correct. Toute différence = faille à corriger.
\set ON_ERROR_STOP 0
-- Liste blanche : une adresse non invitée ne peut pas créer de compte
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000009','pirate@x.fr');           -- ATTENDU : ERREUR « Adresse non autorisée »
insert into auth.users(id,email,raw_user_meta_data) values ('00000000-0000-0000-0000-000000000001','elouanlaze.contact@gmail.com','{"full_name":"Elouan"}'); -- ATTENDU : OK (fondateur)
select email, is_super_admin from profiles;                                                               -- ATTENDU : elouan | t
set role authenticated;
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000001',false);
insert into companies(id,name,seats) values ('11111111-1111-1111-1111-111111111111','Boulangerie',2);
insert into company_modules values ('11111111-1111-1111-1111-111111111111','clients',true);
select invite_member('11111111-1111-1111-1111-111111111111','sophie@b.fr','admin') is not null as invite_ok; -- ATTENDU : t
insert into staff_whitelist(email) values ('collegue@lazeone.com');                                         -- ATTENDU : OK
reset role;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000002','Sophie@B.fr');            -- ATTENDU : OK (invitée)
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000005','collegue@lazeone.com');    -- ATTENDU : OK
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000003','intrus@x.fr');             -- ATTENDU : ERREUR « Adresse non autorisée »
select email, is_super_admin from profiles order by email;                                                -- ATTENDU : collegue t, elouan t, sophie f
select count(*) as liste_personnel from staff_whitelist;                                                  -- ATTENDU : 0
set role authenticated;
-- Sophie (admin)
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000002',false);
select accept_invitations() as sophie_accepte;                                                            -- ATTENDU : 1
select invite_member('11111111-1111-1111-1111-111111111111','new@b.fr','member') is not null as sophie_invite; -- ATTENDU : t
select invite_member('11111111-1111-1111-1111-111111111111','new2@b.fr','member');                        -- ATTENDU : ERREUR places
update companies set seats=99; select seats from companies;                                               -- ATTENDU : 2
insert into company_modules values ('11111111-1111-1111-1111-111111111111','prospection',true);           -- ATTENDU : ERREUR RLS
update profiles set is_super_admin=true where id=auth.uid();                                              -- ATTENDU : ERREUR
insert into staff_whitelist(email) values ('complice@x.fr');                                              -- ATTENDU : ERREUR RLS
select count(*) as sophie_voit_liste from staff_whitelist;                                                -- ATTENDU : 0
select update_member('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000002','member','active'); -- ATTENDU : ERREUR dernier admin
select email_allowed('x@x.fr');                                                                           -- ATTENDU : ERREUR permission
-- ---------- Données des outils (étape 4) ----------
reset role; insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000004','new@b.fr'); set role authenticated;
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000004',false);
select accept_invitations() as membre_accepte;                                                                -- ATTENDU : 1
select save_module_data('11111111-1111-1111-1111-111111111111','clients','{"clients":[{"nom":"Café du Port"}]}',0); -- ATTENDU : 1
select save_module_data('11111111-1111-1111-1111-111111111111','clients','{"clients":[]}',0);                 -- ATTENDU : ERREUR conflit
select save_module_data('11111111-1111-1111-1111-111111111111','prospection','{}',0);                         -- ATTENDU : ERREUR accès (module non activé)
insert into module_data(company_id,module_key,data) values ('11111111-1111-1111-1111-111111111111','prospection','{}'); -- ATTENDU : ERREUR RLS
select count(*) as membre_sauvegardes from module_backups;                                                  -- ATTENDU : 0 (réservé aux admins)
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000002',false);
select save_module_data('11111111-1111-1111-1111-111111111111','clients','{"clients":[{"nom":"Café du Port"},{"nom":"Hôtel"}]}',1); -- ATTENDU : 2
select count(*) as sophie_sauvegardes from module_backups;                                                  -- ATTENDU : 1
select restore_module_backup((select id from module_backups limit 1));                                      -- ATTENDU : 3
select jsonb_array_length(data->'clients') as clients_apres_restauration from module_data;                  -- ATTENDU : 1
select count(*) as sauvegardes_apres_restauration from module_backups;                                  -- ATTENDU : 2
select count(*) as sophie_voit_notes from company_notes;                                                    -- ATTENDU : 0
-- Un intrus / une autre entreprise ne voit rien
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000005',false);
select count(*) as autre_voit_donnees from module_data;                                                     -- ATTENDU : 0 (le personnel LazeOne ne lit pas les données clients)
-- Suspension : plus d'accès
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000001',false);
insert into company_notes values ('11111111-1111-1111-1111-111111111111','client exigeant');              -- ATTENDU : OK (super-admin)
update companies set status='suspended';
select set_config('request.jwt.uid','00000000-0000-0000-0000-000000000004',false);
select count(*) as suspendu_voit_donnees from module_data;                                                  -- ATTENDU : 0
select save_module_data('11111111-1111-1111-1111-111111111111','clients','{}',3);                           -- ATTENDU : ERREUR accès
