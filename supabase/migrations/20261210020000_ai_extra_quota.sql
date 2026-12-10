-- AI assistant stages 3-4 (Meni, 10.12.2026: "הכל בשלבים"): web search on manufacturer sites and photo/video questions
-- cost more per question, so they have their own daily quota, apart from the 20 book questions.
alter table public.ai_usage add column if not exists extra int not null default 0;
alter table public.ai_usage drop constraint if exists ai_usage_extra_check;
alter table public.ai_usage add constraint ai_usage_extra_check check (extra >= 0);

alter table public.ai_questions drop constraint if exists ai_questions_topic_check;
alter table public.ai_questions add constraint ai_questions_topic_check check (topic in ('all', 'mmt', 'lamtec', 'hmi', 'rwf', 'web', 'image'));

-- Daily: 5 extra questions per user, 30 for the app owner. Returns the number left after this one, or -1 at the limit.
create or replace function public.ai_take_extra_quota()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_limit int := case when public.is_app_owner() then 30 else 5 end;
  v_used int;
  v_day date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  if auth.uid() is null or not public.is_any_member() then
    raise exception 'no access' using errcode = '42501';
  end if;
  insert into public.ai_usage as u (user_id, day, questions, extra) values (auth.uid(), v_day, 0, 1)
    on conflict (user_id, day) do update set extra = u.extra + 1
    where u.extra < v_limit
    returning extra into v_used;
  if v_used is null then return -1; end if;
  return v_limit - v_used;
end $$;

-- The refund is called only by the server function with the service role (code review: a user calling it directly
-- would get unlimited paid searches).
create or replace function public.ai_refund_extra_quota(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set extra = greatest(extra - 1, 0)
  where user_id = p_user and day = (now() at time zone 'Asia/Jerusalem')::date;
$$;

revoke execute on function public.ai_take_extra_quota(), public.ai_refund_extra_quota(uuid) from anon, public, authenticated;
grant execute on function public.ai_take_extra_quota() to authenticated;
grant execute on function public.ai_refund_extra_quota(uuid) to service_role;
