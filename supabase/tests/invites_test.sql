-- Invitation tests. Run after the auth stub, both migrations and the seed.
\set ON_ERROR_STOP on
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'tech@example.com', now()),
  ('00000000-0000-0000-0000-0000000000d2', 'other@example.com', now()),
  ('00000000-0000-0000-0000-0000000000d3', 'unconfirmed@example.com', null);
insert into public.sites (id, name) values ('10000000-0000-0000-0000-0000000000d0', 'DEMO invite site');
insert into public.site_invites (site_id, email, role) values
  ('10000000-0000-0000-0000-0000000000d0', 'tech@example.com', 'viewer_documenter'),
  ('10000000-0000-0000-0000-0000000000d0', 'unconfirmed@example.com', 'viewer_documenter');
insert into public.app_owner_invites (email, label) values ('tech@example.com', 'DEMO-OWNER'), ('unconfirmed@example.com', 'NO');
grant select, insert, update, delete on all tables in schema public to authenticated;
set role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$ declare n int; begin
  select count(*) into n from public.site_invites; assert n = 0, 'clients must not read invitations';
  assert public.claim_my_invites() = 1, 'invited user gets one site';
  assert public.claim_my_invites() = 1, 'claiming twice changes nothing';
  select count(*) into n from public.sites; assert n = 1, 'member sees the invited site';
end $$;

-- A removed member stays removed (review finding 1).
reset role;
delete from public.site_members where user_id = '00000000-0000-0000-0000-0000000000d1';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$ begin assert public.claim_my_invites() = 0, 'removed member must not be re-added by a claim'; end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d2', false);
do $$ begin assert public.claim_my_invites() = 0, 'user without invitation gets nothing'; end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d3', false);
do $$ begin assert public.claim_my_invites() = 0, 'unconfirmed e-mail gets nothing'; end $$;

reset role;
do $$ declare n int; begin
  select count(*) into n from public.app_owners where label = 'DEMO-OWNER'; assert n = 1, 'confirmed owner e-mail becomes an app owner';
  select count(*) into n from public.app_owners where label = 'NO'; assert n = 0, 'unconfirmed e-mail never becomes an owner';
end $$;
set role authenticated;
do $$ declare n int; begin select count(*) into n from public.app_owner_invites; assert n = 0, 'clients must not read owner invites'; end $$;
reset role;
select 'INVITE TESTS PASSED';
