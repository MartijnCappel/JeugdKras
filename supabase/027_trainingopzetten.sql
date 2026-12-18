-- KrasApp: trainingopzetten (opgeslagen trainingsopzet met onderdelen en feedback).
-- Trainers en coördinator maken, bekijken en wijzen zich toe; coördinator en maker verwijderen/bewerken.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

create table if not exists public.training_plans (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '',
  goal        text not null default '',
  age         text not null default '',
  space       text not null default '',
  material    text not null default '',
  parts       jsonb not null default '[]',   -- [{id, title, duration, goal, explanation, coachPoints}]
  coach_points text not null default '',
  assigned_to uuid[] not null default '{}',
  created_by  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.training_plan_feedback (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null references public.training_plans(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  score      int not null check (score between 1 and 5),
  text       text not null default '',
  created_at timestamptz not null default now()
);

alter table public.training_plans enable row level security;
alter table public.training_plan_feedback enable row level security;
grant select, insert, update, delete on public.training_plans, public.training_plan_feedback to authenticated;
grant all on public.training_plans, public.training_plan_feedback to service_role;

create or replace function public.is_plan_user()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('trainer') or public.has_role('coordinator');
$$;
revoke all on function public.is_plan_user() from public, anon;
grant execute on function public.is_plan_user() to authenticated;

drop policy if exists "opzetten zien" on public.training_plans;
create policy "opzetten zien" on public.training_plans for select to authenticated using (public.is_plan_user());

drop policy if exists "opzetten maken" on public.training_plans;
create policy "opzetten maken" on public.training_plans for insert to authenticated
with check (public.is_plan_user() and created_by = auth.uid());

drop policy if exists "opzetten wijzigen" on public.training_plans;
create policy "opzetten wijzigen" on public.training_plans for update to authenticated
using (public.is_plan_user() and (created_by = auth.uid() or public.has_role('coordinator')))
with check (public.is_plan_user() and (created_by = auth.uid() or public.has_role('coordinator')));

drop policy if exists "opzetten verwijderen" on public.training_plans;
create policy "opzetten verwijderen" on public.training_plans for delete to authenticated
using (public.is_plan_user() and (created_by = auth.uid() or public.has_role('coordinator')));

-- Jezelf toewijzen of de toewijzing intrekken mag elke trainer/coördinator (alleen jouw eigen id)
create or replace function public.assign_training_plan(p_plan uuid, p_assign boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_plan_user() then raise exception 'Geen recht'; end if;
  update public.training_plans
     set assigned_to = case when p_assign
           then (select array(select distinct unnest(assigned_to || auth.uid())))
           else array_remove(assigned_to, auth.uid()) end
   where id = p_plan;
end;
$$;
revoke all on function public.assign_training_plan(uuid, boolean) from public, anon;
grant execute on function public.assign_training_plan(uuid, boolean) to authenticated;

drop policy if exists "feedback zien" on public.training_plan_feedback;
create policy "feedback zien" on public.training_plan_feedback for select to authenticated using (public.is_plan_user());

drop policy if exists "feedback geven" on public.training_plan_feedback;
create policy "feedback geven" on public.training_plan_feedback for insert to authenticated
with check (public.is_plan_user() and user_id = auth.uid());

drop policy if exists "feedback verwijderen" on public.training_plan_feedback;
create policy "feedback verwijderen" on public.training_plan_feedback for delete to authenticated
using (public.is_plan_user() and (user_id = auth.uid() or public.has_role('coordinator')));
