-- AI assistant pilot (Meni, 8.12.2026): a technician asks in their own words; the server function "ask" answers ONLY
-- by pointing at content that is already published and verified (guide steps, book items, fault codes).
-- This migration: a daily question quota per user and a question log the owner can review.
-- The Anthropic API key lives only in the Edge Function secrets (ANTHROPIC_API_KEY), never in the DB or the app.

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  questions int not null default 0 check (questions >= 0),
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;   -- no client policies: only the functions below

create table if not exists public.ai_questions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null check (topic in ('mmt', 'lamtec')),
  question text not null check (length(question) between 1 and 500),
  status text not null check (status in ('answered', 'not_in_book', 'out_of_scope', 'refer', 'error')),
  refs text[] not null default '{}',
  notes text[] not null default '{}',
  model text,
  input_tokens int,
  output_tokens int
);
alter table public.ai_questions enable row level security;
-- The owner reads every question (to review answers); a user reads only their own.
create policy ai_questions_read on public.ai_questions for select to authenticated
  using (public.is_app_owner() or (user_id = auth.uid() and public.access_ok()));

-- Daily limit per user: 20 questions, 100 for the app owner. Returns the number left after this one, or -1 when the
-- limit is reached. Refuses users without access (blocked customer, wrong device, no site).
create or replace function public.ai_take_quota()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_limit int := case when public.is_app_owner() then 100 else 20 end;
  v_used int;
  v_day date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  if auth.uid() is null or not public.is_any_member() then
    raise exception 'no access' using errcode = '42501';
  end if;
  insert into public.ai_usage as u (user_id, day, questions) values (auth.uid(), v_day, 1)
    on conflict (user_id, day) do update set questions = u.questions + 1
    where u.questions < v_limit
    returning questions into v_used;
  if v_used is null then return -1; end if;
  return v_limit - v_used;
end $$;

-- Gives back the quota when the AI call failed (network, service down), so a failure does not cost the user a question.
create or replace function public.ai_refund_quota()
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set questions = greatest(questions - 1, 0)
  where user_id = auth.uid() and day = (now() at time zone 'Asia/Jerusalem')::date;
$$;

create or replace function public.ai_log(p_topic text, p_question text, p_status text, p_refs text[], p_notes text[],
                                         p_model text, p_in int, p_out int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_any_member() then
    raise exception 'no access' using errcode = '42501';
  end if;
  insert into public.ai_questions (user_id, topic, question, status, refs, notes, model, input_tokens, output_tokens)
  values (auth.uid(), p_topic, left(p_question, 500), p_status, coalesce(p_refs, '{}'), coalesce(p_notes, '{}'), p_model, p_in, p_out);
end $$;

revoke execute on function public.ai_take_quota(), public.ai_refund_quota(), public.ai_log(text, text, text, text[], text[], text, int, int) from anon, public;
grant execute on function public.ai_take_quota(), public.ai_refund_quota(), public.ai_log(text, text, text, text[], text[], text, int, int) to authenticated;
