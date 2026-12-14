-- Trial link (Meni, 14.12.2026): "a link for a customer that is active for 10 minutes from the start of the trial and then closes".
-- A trial is a customer row with trial_minutes set. The link carries a random user name + password (made in the browser of the
-- owner, never stored). The clock starts at the first entry (claim_device) and the trial is locked to that one device.
-- After trial_started_at + trial_minutes, access_ok() is false: the server refuses every read, write and AI question.

alter table public.customers
  add column if not exists trial_minutes int check (trial_minutes is null or trial_minutes between 1 and 1440),
  add column if not exists trial_started_at timestamptz;

-- End of the trial for a customer row (null = not a trial, or not started yet).
create or replace function public.trial_end(p_minutes int, p_started timestamptz)
returns timestamptz language sql immutable set search_path = '' as $$
  select case when p_minutes is null or p_started is null then null else p_started + make_interval(mins => p_minutes) end
$$;

create or replace function public.access_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select not c.blocked and c.removed_at is null
           and (not c.device_lock or (c.bound_session is not null and c.bound_session = public.jwt_session()))
           and (c.trial_minutes is null or (c.trial_started_at is not null and now() < public.trial_end(c.trial_minutes, c.trial_started_at)))
    from public.customers c where c.user_id = auth.uid()), true)
$$;

-- Same as before, plus: a trial starts its clock on the first device claim, and an ended trial answers 'trial_expired'.
create or replace function public.claim_device(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  c public.customers%rowtype;
  v_hash text;
  v_sess text := public.jwt_session();
begin
  select * into c from public.customers where user_id = auth.uid() for update;
  if not found then return 'not_customer'; end if;
  if c.blocked or c.removed_at is not null then return 'blocked'; end if;
  if c.trial_minutes is not null and c.trial_started_at is not null
     and now() >= public.trial_end(c.trial_minutes, c.trial_started_at) then return 'trial_expired'; end if;
  if not c.device_lock then return 'ok'; end if;
  if p_token is null or length(p_token) < 16 or v_sess is null then return 'other_device'; end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if c.device_hash is null then
    update public.customers set device_hash = v_hash, bound_session = v_sess, device_bound_at = now(),
                                trial_started_at = case when c.trial_minutes is not null then coalesce(c.trial_started_at, now()) end
      where user_id = c.user_id;
    return 'ok';
  elsif c.device_hash = v_hash then
    update public.customers set bound_session = v_sess where user_id = c.user_id;   -- same phone, new sign-in
    return 'ok';
  end if;
  return 'other_device';
end $$;

-- The caller's own trial end (null = not a trial). The app shows a countdown and closes itself at that time.
create or replace function public.my_trial_end()
returns timestamptz language sql stable security definer set search_path = '' as $$
  select public.trial_end(c.trial_minutes, c.trial_started_at) from public.customers c where c.user_id = auth.uid()
$$;

-- Owner makes a trial: the same as adding a customer, with a time limit.
create or replace function public.admin_add_trial(p_name text, p_username text, p_password text, p_minutes int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.owner_guard();
  if p_minutes is null or p_minutes not between 1 and 1440 then raise exception 'trial minutes 1 to 1440' using errcode = '22023'; end if;
  v_id := public.admin_add_customer(p_name, p_username, p_password);
  update public.customers set trial_minutes = p_minutes where user_id = v_id;
  return v_id;
end $$;

-- The list now tells the owner about trials (return type changes, so drop first).
drop function if exists public.admin_list_customers();
create function public.admin_list_customers()
returns table (user_id uuid, name text, username text, device_lock boolean, has_device boolean, device_bound_at timestamptz,
               blocked boolean, last_sign_in_at timestamptz, created_at timestamptz, trial_minutes int, trial_ends_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  return query select c.user_id, c.name, c.username, c.device_lock, c.device_hash is not null, c.device_bound_at, c.blocked,
                      u.last_sign_in_at, c.created_at, c.trial_minutes, public.trial_end(c.trial_minutes, c.trial_started_at)
    from public.customers c join auth.users u on u.id = c.user_id
    where c.removed_at is null order by c.created_at;
end $$;

revoke execute on function public.trial_end(int, timestamptz) from public, anon, authenticated;
revoke execute on function public.my_trial_end(), public.admin_add_trial(text, text, text, int), public.admin_list_customers() from public, anon;
grant execute on function public.my_trial_end(), public.admin_add_trial(text, text, text, int), public.admin_list_customers() to authenticated;
