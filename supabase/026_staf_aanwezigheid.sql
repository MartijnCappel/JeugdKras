-- KrasApp: staf kan aangeven of hij aan- of afwezig is bij een training.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

create table if not exists public.training_staff_attendance (
  training_id uuid not null references public.trainings(id) on delete cascade,
  staff_id    uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'onbekend' check (status in ('aanwezig', 'afwezig', 'onbekend')),
  primary key (training_id, staff_id)
);
alter table public.training_staff_attendance enable row level security;
grant select, insert, update, delete on public.training_staff_attendance to authenticated;
grant all on public.training_staff_attendance to service_role;

drop policy if exists "staf aanwezigheid zien" on public.training_staff_attendance;
create policy "staf aanwezigheid zien" on public.training_staff_attendance for select to authenticated
using (public.is_staff() and public.can_see_training(training_id));

drop policy if exists "staf aanwezigheid invullen" on public.training_staff_attendance;
create policy "staf aanwezigheid invullen" on public.training_staff_attendance for insert to authenticated
with check (public.is_staff() and (staff_id = auth.uid() or public.has_role('coordinator')));

drop policy if exists "staf aanwezigheid wijzigen" on public.training_staff_attendance;
create policy "staf aanwezigheid wijzigen" on public.training_staff_attendance for update to authenticated
using (public.is_staff() and (staff_id = auth.uid() or public.has_role('coordinator')))
with check (public.is_staff() and (staff_id = auth.uid() or public.has_role('coordinator')));

drop policy if exists "staf aanwezigheid verwijderen" on public.training_staff_attendance;
create policy "staf aanwezigheid verwijderen" on public.training_staff_attendance for delete to authenticated
using (public.is_staff() and (staff_id = auth.uid() or public.has_role('coordinator')));

do $$
begin
  begin alter publication supabase_realtime add table public.training_staff_attendance; exception when others then null; end;
end $$;
