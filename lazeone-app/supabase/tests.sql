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
