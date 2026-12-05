begin;

create table public.studyhub_login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  signed_in_at timestamptz not null default now()
);

create index studyhub_login_events_time_idx on public.studyhub_login_events (signed_in_at desc);
create index studyhub_login_events_user_idx on public.studyhub_login_events (user_id);

alter table public.studyhub_login_events enable row level security;
revoke all on table public.studyhub_login_events from public, anon, authenticated, service_role;
grant insert (user_id), select (user_id, signed_in_at) on table public.studyhub_login_events to service_role;

create function public.studyhub_login_summary()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'last24Hours', count(*) filter (where signed_in_at >= now() - interval '24 hours'),
    'last7Days', count(*),
    'uniqueAccounts7Days', count(distinct user_id),
    'recent', coalesce((
      select jsonb_agg(event.signed_in_at order by event.signed_in_at desc)
      from (
        select signed_in_at
        from public.studyhub_login_events
        where signed_in_at >= now() - interval '7 days'
        order by signed_in_at desc
        limit 20
      ) event
    ), '[]'::jsonb)
  )
  from public.studyhub_login_events
  where signed_in_at >= now() - interval '7 days';
$$;

revoke all on function public.studyhub_login_summary() from public, anon, authenticated, service_role;
grant execute on function public.studyhub_login_summary() to service_role;

commit;
