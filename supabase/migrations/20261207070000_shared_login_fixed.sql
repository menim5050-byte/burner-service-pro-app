-- The shared field account (one password for all field users, Meni 7.12.2026) must not be able to change
-- its own password, e-mail or phone through the sign-in API: one person could lock everyone out.
-- The sign-in service updates auth.users as its own role; such changes to these columns are dropped
-- (the old values are kept, sign-in itself keeps working). Changes made as `postgres` (SQL by the owner,
-- or by Claude when Meni sends a new password) still apply.
create or replace function public.keep_shared_login_fixed()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.email = 'field.technician@example.com' and current_user <> 'postgres' then
    new.encrypted_password := old.encrypted_password;
    new.email := old.email;
    new.email_change := old.email_change;
    new.phone := old.phone;
    new.phone_change := old.phone_change;
  end if;
  return new;
end $$;
revoke execute on function public.keep_shared_login_fixed() from public, anon, authenticated;

drop trigger if exists keep_shared_login_fixed on auth.users;
create trigger keep_shared_login_fixed before update on auth.users
  for each row execute function public.keep_shared_login_fixed();
