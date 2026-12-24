-- Customers by name + e-mail. Runs after customers_test.sql (uses its owner, site and pg_temp.as_user).
\set ON_ERROR_STOP on
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3', 's0');
do $$ begin perform public.admin_add_email_customer('x', 'x@y.co', 'abcde23456'); raise exception 'non-owner added'; exception when insufficient_privilege then null; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
do $$ begin perform public.admin_add_email_customer('x', 'not-an-email', 'abcde23456'); raise exception 'bad email'; exception when invalid_parameter_value then null; end $$;
select public.admin_add_email_customer('דוד', '  David@Example.org ', 'abcde23456') as dv \gset
do $$ begin perform public.admin_add_email_customer('דוד 2', 'david@example.org', 'abcde23456'); raise exception 'dup'; exception when unique_violation then null; end $$;
do $$ begin assert (select email = 'david@example.org' and username ~ '^m-[0-9a-f]{24}$' from public.admin_list_customers() where name = 'דוד'), 'listed with e-mail'; end $$;
select pg_temp.as_user(:'dv', 'sess-D1');
do $$ begin assert public.claim_device('david-phone-token-000001') = 'ok'; assert public.is_any_member(), 'link customer open'; end $$;
-- block and remove close the access
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_block_customer(:'dv', true);
select pg_temp.as_user(:'dv', 'sess-D1');
do $$ begin assert not public.is_any_member(), 'blocked'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner'); select public.admin_remove_customer(:'dv');
select pg_temp.as_user(:'dv', 'sess-D2');
do $$ begin assert public.claim_device('david-phone-token-000001') = 'blocked'; assert not public.is_any_member(), 'removed'; end $$;
-- added again: same account, new phone may bind
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
select public.admin_add_email_customer('דוד', 'david@example.org', 'fghjk23456') as dv2 \gset
select (:'dv2' = :'dv') as same_account \gset
\if :same_account
\else
  do $$ begin raise exception 'a removed customer must come back on the same account'; end $$;
\endif
select pg_temp.as_user(:'dv', 'sess-D3');
do $$ begin assert public.claim_device('david-phone-token-000002') = 'ok'; assert public.is_any_member(), 'back'; end $$;
reset role;
do $$ declare h text; u text; begin
  select 'm-' || substr(encode(sha256(convert_to('david@example.org', 'UTF8')), 'hex'), 1, 24) || '@customers.example.com' into u;
  select encrypted_password into h from auth.users where email = u;
  assert h = crypt('fghjk23456', h), 'new password';
end $$;
-- with a super password: an e-mail customer binds without it, a user-name customer is still asked
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2', 's-owner');
select public.admin_set_master_password('Super-pass-1');
select public.admin_add_email_customer('רונית', 'ronit@example.org', 'abcde23456') as ro \gset
select public.admin_add_customer('ישן', 'oldstyle', 'Pass123') as old \gset
select pg_temp.as_user(:'ro', 'sess-R1');
do $$ begin assert public.claim_device('ronit-phone-token-000001') = 'ok'; assert public.is_any_member(), 'no super password for e-mail customers'; end $$;
select pg_temp.as_user(:'ro', 'sess-R2');
do $$ begin assert public.claim_device('ronit-phone-token-000002') = 'other_device', 'still one phone'; end $$;
select pg_temp.as_user(:'old', 'sess-O1');
do $$ begin assert public.claim_device('old-phone-token-00000001') = 'needs_master'; assert not public.is_any_member(); end $$;
reset role;
delete from public.app_master;
set role anon;
do $$ begin perform public.admin_add_email_customer('x', 'x@y.co', 'abcde23456'); raise exception 'anon called'; exception when insufficient_privilege then null; end $$;
reset role;
select 'CUSTOMER EMAIL TESTS PASSED' as result;
