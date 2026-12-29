-- Question log and quota refund only from the server function (service role). Code review 29.12.2026: a signed-in user could
-- call ai_refund_quota in a loop (unlimited questions) or write any text of any size to the log with ai_log.
-- The two old functions stay until the new server function is live (next migration, 20261229020000).
create or replace function public.ai_refund_book_quota(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set questions = greatest(questions - 1, 0)
  where user_id = p_user and day = (now() at time zone 'Asia/Jerusalem')::date;
$$;

create or replace function public.ai_log_server(p_user uuid, p_topic text, p_question text, p_status text, p_refs text[], p_notes text[],
                                                p_model text, p_in int, p_out int)
returns void language sql security definer set search_path = '' as $$
  insert into public.ai_questions (user_id, topic, question, status, refs, notes, model, input_tokens, output_tokens)
  values (p_user, p_topic, left(p_question, 500), p_status, coalesce(p_refs[1:80], '{}'),
          coalesce((select array_agg(left(n, 1200)) from unnest(p_notes[1:60]) n), '{}'), p_model, p_in, p_out);
$$;

revoke execute on function public.ai_refund_book_quota(uuid), public.ai_log_server(uuid, text, text, text, text[], text[], text, int, int) from anon, public, authenticated;
grant execute on function public.ai_refund_book_quota(uuid), public.ai_log_server(uuid, text, text, text, text[], text[], text, int, int) to service_role;
