-- KrasApp: dashboard — telt het aantal keer inloggen per week.
-- Elke gebruiker legt bij het inloggen één regel vast; alleen de coördinator kan ze lezen.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

create table if not exists public.login_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists login_events_at_idx on public.login_events (at);
alter table public.login_events enable row level security;
grant select, insert on public.login_events to authenticated;
grant all on public.login_events to service_role;
grant usage, select on sequence public.login_events_id_seq to authenticated, service_role;

drop policy if exists "login vastleggen" on public.login_events;
create policy "login vastleggen" on public.login_events for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "logins zien" on public.login_events;
create policy "logins zien" on public.login_events for select to authenticated
using (public.has_role('coordinator'));
