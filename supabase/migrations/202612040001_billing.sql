begin;

create table public.studyhub_billing_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  checkout_ref uuid,
  checkout_session_id text,
  checkout_expires_at bigint,
  deleting boolean not null default false,
  deletion_ref uuid,
  deletion_started_at timestamptz,
  revision integer not null default 0,
  premium_until timestamptz
);

create table public.studyhub_stripe_events (
  id text primary key,
  received_at timestamptz not null default now()
);

alter table public.studyhub_billing_accounts enable row level security;
alter table public.studyhub_stripe_events enable row level security;
revoke all on table public.studyhub_billing_accounts, public.studyhub_stripe_events
  from public, anon, authenticated, service_role;
grant select, insert, update on table public.studyhub_billing_accounts to service_role;
grant select, insert on table public.studyhub_stripe_events to service_role;

create function public.studyhub_reserve_checkout(p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account public.studyhub_billing_accounts%rowtype;
  current_second bigint := floor(extract(epoch from now()));
begin
  insert into public.studyhub_billing_accounts(user_id)
    values (p_user_id) on conflict (user_id) do nothing;

  select * into strict account from public.studyhub_billing_accounts
    where user_id = p_user_id for update;

  if account.deleting or account.premium_until > now() then
    return null;
  end if;

  -- Keep the reservation briefly after Stripe's deadline before opening a new checkout or deleting.
  if account.checkout_expires_at + 300 > current_second then
    if account.checkout_session_id is null or account.checkout_expires_at <= current_second then
      return null;
    end if;
    return pg_catalog.to_jsonb(account) || '{"existing": true}'::jsonb;
  end if;

  update public.studyhub_billing_accounts
  set checkout_ref = pg_catalog.gen_random_uuid(), checkout_session_id = null,
      checkout_expires_at = current_second + 2700
  where user_id = p_user_id
  returning * into strict account;

  return pg_catalog.to_jsonb(account);
end;
$$;

create function public.studyhub_reserve_account_deletion(p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  account public.studyhub_billing_accounts%rowtype;
begin
  insert into public.studyhub_billing_accounts(user_id)
    values (p_user_id) on conflict (user_id) do nothing;

  select * into strict account from public.studyhub_billing_accounts
    where user_id = p_user_id for update;

  if account.checkout_expires_at + 300 > floor(extract(epoch from now())) then
    return null;
  end if;

  if account.deleting and account.deletion_started_at > now() - interval '2 minutes' then
    return '{"busy": true}'::jsonb;
  end if;

  update public.studyhub_billing_accounts
  set deleting = true, deletion_ref = pg_catalog.gen_random_uuid(), deletion_started_at = now()
  where user_id = p_user_id
  returning * into strict account;
  return pg_catalog.jsonb_build_object(
    'stripe_customer_id', account.stripe_customer_id, 'deletion_ref', account.deletion_ref
  );
end;
$$;

create function public.studyhub_apply_stripe_event(
  p_event_id text, p_customer_id text, p_expected_revision integer, p_premium_until timestamptz
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_revision integer;
begin
  select revision into current_revision from public.studyhub_billing_accounts
    where stripe_customer_id = p_customer_id for update;

  if not found then
    return 'unknown_customer';
  end if;

  if exists (select 1 from public.studyhub_stripe_events where id = p_event_id) then
    return 'duplicate';
  end if;

  if current_revision <> p_expected_revision then
    return 'retry';
  end if;

  insert into public.studyhub_stripe_events(id) values (p_event_id) on conflict (id) do nothing;
  if not found then
    return 'duplicate';
  end if;

  update public.studyhub_billing_accounts
  set premium_until = p_premium_until, revision = revision + 1
  where stripe_customer_id = p_customer_id;
  return 'applied';
end;
$$;

revoke all on function public.studyhub_reserve_checkout(uuid),
  public.studyhub_reserve_account_deletion(uuid),
  public.studyhub_apply_stripe_event(text, text, integer, timestamptz)
  from public, anon, authenticated;

grant execute on function public.studyhub_reserve_checkout(uuid),
  public.studyhub_reserve_account_deletion(uuid),
  public.studyhub_apply_stripe_event(text, text, integer, timestamptz)
  to service_role;

commit;
