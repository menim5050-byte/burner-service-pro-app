-- Customers by name + e-mail (Meni, 24.12.2026): "I set the customer list by name and e-mail, the customer gets a link
-- and enters; when I cancel a customer it is blocked". The sign-in account is still a made-up address
-- (m-<hash of the e-mail>@customers.example.com), so no mail is ever sent and every existing rule applies as before:
-- one phone, block, remove, release. The real e-mail is only shown to the owner.
-- Meni, 24.12.2026 ("לא לתת סיסמת על"): a customer added by e-mail is not asked for the super password on a new phone.
-- Customers with a user name (added before) are still asked for it.

alter table public.customers add column if not exists email text;

create or replace function public.admin_add_email_customer(p_name text, p_email text, p_password text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_mail text := lower(btrim(p_email));
  v_user text;
  v_id uuid;
  v_removed timestamptz;
begin
  perform public.owner_guard();
  if v_mail is null or length(v_mail) > 254 or v_mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'not a valid email' using errcode = '22023';
  end if;
  -- same formula as emailUsername() in the app
  v_user := 'm-' || substr(encode(sha256(convert_to(v_mail, 'UTF8')), 'hex'), 1, 24);
  select user_id, removed_at into v_id, v_removed from public.customers where username = v_user for update;
  if not found then
    v_id := public.admin_add_customer(p_name, v_user, p_password);
  else
    if v_removed is null then raise exception 'email already used' using errcode = '23505'; end if;
    -- added again after "remove": the same account comes back, so old journal entries keep their author
    update public.customers set removed_at = null, blocked = false, name = btrim(p_name), device_hash = null,
                                bound_session = null, device_bound_at = null, master_fails = 0, master_locked_until = null
      where user_id = v_id;
    perform public.admin_set_customer_password(v_id, p_password);
    insert into public.site_members (site_id, user_id, role)
      select m.site_id, v_id, 'viewer_documenter' from public.site_members m where m.user_id = auth.uid() and m.role = 'publisher'
      on conflict do nothing;
  end if;
  update public.customers set email = v_mail where user_id = v_id;
  return v_id;
end $$;

-- Same as the super password version, with one change: customers that have an e-mail bind without the super password.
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
  if not c.device_lock then return case when public.master_is_set() then 'blocked' else 'ok' end; end if;
  if p_token is null or length(p_token) < 16 or v_sess is null then return 'other_device'; end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if c.device_hash is null then
    if c.trial_minutes is null and c.email is null and public.master_is_set() then return 'needs_master'; end if;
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

-- The owner's list now shows the e-mail (return type changes, so drop first).
drop function if exists public.admin_list_customers();
create function public.admin_list_customers()
returns table (user_id uuid, name text, username text, device_lock boolean, has_device boolean, device_bound_at timestamptz,
               blocked boolean, last_sign_in_at timestamptz, created_at timestamptz, trial_minutes int, trial_ends_at timestamptz,
               email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.owner_guard();
  return query select c.user_id, c.name, c.username, c.device_lock, c.device_hash is not null, c.device_bound_at, c.blocked,
                      u.last_sign_in_at, c.created_at, c.trial_minutes, public.trial_end(c.trial_minutes, c.trial_started_at), c.email
    from public.customers c join auth.users u on u.id = c.user_id
    where c.removed_at is null order by c.created_at;
end $$;

revoke execute on function public.admin_add_email_customer(text, text, text), public.admin_list_customers() from public, anon;
grant execute on function public.admin_add_email_customer(text, text, text), public.admin_list_customers() to authenticated;
