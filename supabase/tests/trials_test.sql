-- Trial link: clock starts on first device claim, one device, closes after trial_minutes. Runs after customers_test.sql.
\set ON_ERROR_STOP on
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
do $$ begin perform public.admin_add_trial('ניסיון', 'trial-ab12', 'Pass123456', 0); raise exception 'zero minutes'; exception when invalid_parameter_value then null; end $$;
select public.admin_add_trial('ניסיון לקוח', 'trial-ab12', 'Pass123456', 10) as tr \gset
do $$ begin assert (select trial_minutes = 10 and trial_ends_at is null from public.admin_list_customers() where username = 'trial-ab12'), 'not started yet'; end $$;
-- customer cannot make trials
select pg_temp.as_user(:'tr', 'sess-X');
do $$ begin perform public.admin_add_trial('x', 'trial-x1', 'Pass123456', 10); raise exception 'customer made trial'; exception when insufficient_privilege then null; end $$;
-- before first claim: nothing; my_trial_end null
do $$ begin assert not public.is_any_member(), 'no data before claim'; assert public.my_trial_end() is null; end $$;
-- first claim starts the clock
select pg_temp.as_user(:'tr', 'sess-P1');
do $$ begin assert public.claim_device('trial-phone-token-000001') = 'ok'; assert public.is_any_member(), 'trial open';
  assert public.my_trial_end() between now() + interval '9 minutes 59 seconds' and now() + interval '10 minutes 1 second', 'ends in 10 min'; end $$;
-- second phone refused
select pg_temp.as_user(:'tr', 'sess-P2');
do $$ begin assert public.claim_device('trial-phone-token-000002') = 'other_device'; assert not public.is_any_member(); end $$;
-- same phone, new session: still the same end time (clock not restarted)
reset role; update public.customers set trial_started_at = trial_started_at - interval '9 minutes' where user_id = :'tr'; set role authenticated;
select pg_temp.as_user(:'tr', 'sess-P3');
do $$ begin assert public.claim_device('trial-phone-token-000001') = 'ok'; assert public.is_any_member();
  assert public.my_trial_end() < now() + interval '61 seconds', 'clock not restarted'; end $$;
-- time passes: closed everywhere
reset role; update public.customers set trial_started_at = trial_started_at - interval '2 minutes' where user_id = :'tr'; set role authenticated;
do $$ begin assert not public.is_any_member(), 'expired: no data'; assert not public.is_site_member('00000000-0000-0000-0000-00000000c001');
  assert not exists (select 1 from public.site_members), 'expired: own membership hidden'; end $$;
select pg_temp.as_user(:'tr', 'sess-P4');
do $$ begin assert public.claim_device('trial-phone-token-000001') = 'trial_expired'; assert not public.is_any_member(); end $$;
-- releasing the device does not restart an ended trial
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_release_device(:'tr');
select pg_temp.as_user(:'tr', 'sess-P5');
do $$ begin assert public.claim_device('trial-phone-token-000009') = 'trial_expired'; assert not public.is_any_member(); end $$;
-- normal customers and owner unaffected
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
do $$ begin assert public.is_any_member(), 'owner fine'; assert public.my_trial_end() is null; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1', 'shared-9');
do $$ begin assert public.claim_device(null) = 'ok'; assert public.is_any_member(), 'shared fine'; end $$;
set role anon;
do $$ begin perform public.my_trial_end(); raise exception 'anon called'; exception when insufficient_privilege then null; end $$;
reset role;
select 'TRIAL TESTS PASSED' as result;
