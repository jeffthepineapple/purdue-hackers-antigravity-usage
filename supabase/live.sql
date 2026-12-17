-- Live tracker: apply after schema.sql. Safe to re-run.
create table if not exists public.live_presence (
  install_id  uuid        primary key,
  username    text        not null,
  input       bigint      not null default 0,
  cache_read  bigint      not null default 0,
  output      bigint      not null default 0,
  messages    bigint      not null default 0,
  model       text        not null default 'unknown',
  day         date,
  started_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create index if not exists live_presence_last_seen on public.live_presence (last_seen desc);

create table if not exists public.live_events (
  id          bigserial   primary key,
  install_id  uuid        not null,
  username    text        not null,
  at          timestamptz not null default now(),
  tokens      bigint      not null default 0,
  input       bigint      not null default 0,
  cache_read  bigint      not null default 0,
  output      bigint      not null default 0,
  messages    integer     not null default 0,
  model       text        not null default 'unknown'
);
create index if not exists live_events_at on public.live_events (at desc);

alter table public.live_presence enable row level security;
alter table public.live_events enable row level security;
revoke all on public.live_presence from public, anon, authenticated;
revoke all on public.live_events from public, anon, authenticated;

-- The bridge calls this every few seconds with cumulative totals for its selected usage.
-- The server compares them to the last totals and records only the positive delta in the feed.
create or replace function public.submit_live(
  p_installation uuid,
  p_display_name text,
  p_input bigint default 0,
  p_cache_read bigint default 0,
  p_output bigint default 0,
  p_messages bigint default 0,
  p_model text default 'unknown',
  p_day date default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := btrim(coalesce(p_display_name, ''));
  v_in   bigint := greatest(coalesce(p_input, 0), 0);
  v_cr   bigint := greatest(coalesce(p_cache_read, 0), 0);
  v_out  bigint := greatest(coalesce(p_output, 0), 0);
  v_msgs bigint := greatest(coalesce(p_messages, 0), 0);
  v_model text := left(coalesce(nullif(btrim(p_model), ''), 'unknown'), 80);
  prev record;
  d_in bigint; d_cr bigint; d_out bigint; d_msgs bigint;
begin
  if p_installation is null then
    raise exception 'installation is required';
  end if;
  if v_user !~ '^[A-Za-z0-9._\- ]{2,40}$' then
    raise exception 'a valid username (2-40 chars: letters, digits, . _ - space) is required';
  end if;
  select input, cache_read, output, messages into prev
    from public.live_presence where install_id = p_installation for update;
  if found then
    d_in := greatest(v_in - prev.input, 0);
    d_cr := greatest(v_cr - prev.cache_read, 0);
    d_out := greatest(v_out - prev.output, 0);
    d_msgs := greatest(v_msgs - prev.messages, 0);
  else
    d_in := v_in; d_cr := v_cr; d_out := v_out; d_msgs := v_msgs;
  end if;
  if (d_in + d_cr + d_out) > 0 or d_msgs > 0 then
    insert into public.live_events (install_id, username, tokens, input, cache_read, output, messages, model)
    values (p_installation, v_user, d_in + d_cr + d_out, d_in, d_cr, d_out, d_msgs, v_model);
  end if;
  insert into public.live_presence
    (install_id, username, input, cache_read, output, messages, model, day, started_at, last_seen)
  values
    (p_installation, v_user, v_in, v_cr, v_out, v_msgs, v_model, p_day, now(), now())
  on conflict (install_id) do update set
    username = excluded.username,
    input = excluded.input,
    cache_read = excluded.cache_read,
    output = excluded.output,
    messages = excluded.messages,
    model = excluded.model,
    day = excluded.day,
    started_at = case when public.live_presence.last_seen < now() - interval '1 hour'
                      then now() else public.live_presence.started_at end,
    last_seen = now();
  delete from public.live_events where at < now() - interval '2 days';
end $$;
revoke all on function public.submit_live(uuid, text, bigint, bigint, bigint, bigint, text, date) from public;
grant execute on function public.submit_live(uuid, text, bigint, bigint, bigint, bigint, text, date) to anon;

-- Public, read-only live snapshot. No install ids are returned.
create or replace function public.public_live(p_window_minutes integer default 15)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with windowed as (
    select greatest(1, least(120, coalesce(p_window_minutes, 15)))::integer as mins
  ), active as (
    select p.* from public.live_presence p, windowed w
    where p.last_seen >= now() - make_interval(mins => w.mins)
  ), recent as (
    select lower(e.username) as uname,
           sum(e.tokens) as tokens, sum(e.messages) as messages
    from public.live_events e, windowed w
    where e.at >= now() - make_interval(mins => w.mins)
    group by lower(e.username)
  )
  select jsonb_build_object(
    'window_minutes', (select mins from windowed),
    'totals', (select jsonb_build_object(
      'active_users', (select count(distinct lower(username)) from active),
      'total_users', (select count(distinct lower(username)) from public.live_presence),
      'recent_tokens', coalesce((select sum(tokens) from recent), 0),
      'recent_messages', coalesce((select sum(messages) from recent), 0),
      'total_tokens', coalesce((select sum(input + cache_read + output) from public.live_presence), 0),
      'updated', (select max(last_seen) from active)
    )),
    'users', coalesce((select jsonb_agg(t order by t.recent desc, t.total desc, lower(t.username)) from (
      select min(a.username) as username,
             sum(a.input) as input, sum(a.cache_read) as cache_read, sum(a.output) as output,
             sum(a.input + a.cache_read + a.output) as total,
             coalesce(max(r.tokens), 0) as recent,
             max(a.last_seen) as last_seen,
             (array_agg(a.model order by a.last_seen desc))[1] as model
      from active a left join recent r on r.uname = lower(a.username)
      group by lower(a.username)
      limit 50
    ) t), '[]'::jsonb),
    'feed', coalesce((select jsonb_agg(f order by f.at desc) from (
      select username, model, tokens, input, cache_read, output, messages, at
      from public.live_events
      order by at desc
      limit 30
    ) f), '[]'::jsonb)
  );
$$;
revoke all on function public.public_live(integer) from public;
grant execute on function public.public_live(integer) to anon;
