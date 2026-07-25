-- =============================================
-- MotoRush — CRITICAL: close two privilege-escalation holes
--
-- "Own profile update" (schema.sql) is `for update using (auth.uid() = id)`
-- with no column restriction, and "Driver updates own record" on
-- `drivers` is the same shape. RLS is row-level, not column-level, so
-- either policy alone lets a user PATCH their own row to anything —
-- confirmed live against the production DB with real test accounts:
--   - a customer PATCHing their own profiles.role to 'admin' succeeded
--   - a customer PATCHing their own profiles.wallet_balance succeeded
--   - a brand-new, unapproved driver PATCHing drivers.approved=true
--     succeeded, completely bypassing document review
-- Both were pre-existing (not introduced by this session's work), but
-- became actively dangerous now that wallet_balance carries real value
-- and this migration is closing them as a priority.
--
-- Fix strategy (two different mechanisms, chosen per column):
--
-- wallet_balance: plain column REVOKE from `authenticated`, with NO
-- exception for admin either -- admin's own wallet adjustments must
-- also go through wallet_adjust() so every change is ledgered. Simple
-- column grants can't distinguish "admin" from "regular user" (both
-- are the same Postgres role, `authenticated` -- MotoRush's "admin" is
-- a profiles.role flag, not a database role), so this only works
-- because we want to block ALL direct client writes, no exceptions.
--
-- role / status / drivers.approved / drivers.approved_at: admin DOES
-- need to keep updating these via direct client calls (suspendProfile,
-- approveDriver, etc. all run from the admin's own authenticated
-- session). A column REVOKE can't allow-admin-but-block-everyone-else
-- since both are the same Postgres role. So these are protected with a
-- BEFORE UPDATE trigger instead, which can check the *business-level*
-- is_admin() flag: allowed if the caller is an admin, or if there's no
-- JWT at all (auth.uid() is null -- a trusted backend/superuser
-- context, e.g. these migrations themselves), blocked otherwise.
-- =============================================

revoke update on public.profiles from authenticated;
grant update (name, phone, avatar_url, status) on public.profiles to authenticated;
-- `status` is reachable at the column-grant level (admin's own suspend/
-- unsuspend calls run as their own authenticated session, not service
-- role) but the guard_profile_privileged_columns trigger below still
-- blocks any non-admin from actually changing it. `role` is left out
-- of the grant entirely -- nothing in the app changes a user's role
-- after signup, so there's no legitimate reason for it to be
-- client-writable at all, admin included.

create or replace function public.guard_profile_privileged_columns()
returns trigger as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status)
     and not public.is_admin() and auth.uid() is not null then
    raise exception 'not authorized to change role or status';
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists guard_profile_privileged_columns on public.profiles;
create trigger guard_profile_privileged_columns
  before update on public.profiles
  for each row execute procedure public.guard_profile_privileged_columns();

create or replace function public.guard_driver_approval_columns()
returns trigger as $$
begin
  if (new.approved is distinct from old.approved or new.approved_at is distinct from old.approved_at)
     and not public.is_admin() and auth.uid() is not null then
    raise exception 'not authorized to change approval status';
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists guard_driver_approval_columns on public.drivers;
create trigger guard_driver_approval_columns
  before update on public.drivers
  for each row execute procedure public.guard_driver_approval_columns();
