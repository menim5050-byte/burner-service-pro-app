-- Extra AI quota (web search, photos): 5 a day per user, 30 for the owner, separate from the 20 book questions.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'tech@example.org'), ('00000000-0000-0000-0000-0000000000f2', 'owner@example.org'), ('00000000-0000-0000-0000-0000000000f3', 'nobody@example.org');
insert into public.app_owners (user_id, label) values ('00000000-0000-0000-0000-0000000000f2', 'Meni');
insert into public.sites (id, name) values ('00000000-0000-0000-0000-00000000d001', 'S');
insert into public.site_members (site_id, user_id, role) values ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000f1', 'viewer_documenter'),
  ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000000f2', 'publisher');
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false), set_config('request.jwt.claims', json_build_object('sub', u)::text, false) $$;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
do $$ begin perform public.ai_take_extra_quota(); raise exception 'non-member got quota'; exception when insufficient_privilege then null; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  assert public.ai_take_quota() = 19, 'book quota first';
  assert public.ai_take_extra_quota() = 4, 'extra 1';
  perform public.ai_take_extra_quota(); perform public.ai_take_extra_quota(); perform public.ai_take_extra_quota();
  assert public.ai_take_extra_quota() = 0, 'extra 5';
  assert public.ai_take_extra_quota() = -1, 'extra limit';
  assert public.ai_take_quota() = 18, 'book quota untouched by extra';
end $$;
do $$ begin perform public.ai_refund_extra_quota('00000000-0000-0000-0000-0000000000f1'); raise exception 'user refunded own quota'; exception when insufficient_privilege then null; end $$;
reset role; set role service_role;
select public.ai_refund_extra_quota('00000000-0000-0000-0000-0000000000f1');
reset role; set role authenticated;
do $$ begin assert public.ai_take_extra_quota() = 0, 'server refund gives one back'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
do $$ begin assert public.ai_take_extra_quota() = 29, 'owner 30'; end $$;
reset role;
do $$ begin assert (select count(*) from public.ai_usage where extra > 0) = 2; end $$;
\echo ai_extra_quota_test OK
