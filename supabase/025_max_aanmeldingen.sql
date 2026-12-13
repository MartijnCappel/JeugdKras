-- KrasApp: maximum aantal aanmeldingen per training (leeg = onbeperkt).
-- Een aanmelding = aanwezigheid 'aanwezig'. Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

alter table public.trainings add column if not exists max_participants int check (max_participants is null or max_participants > 0);

create or replace function public.check_training_full()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  mx int;
  n  int;
begin
  if new.status <> 'aanwezig' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'aanwezig' then return new; end if;
  select max_participants into mx from public.trainings where id = new.training_id;
  if mx is null then return new; end if;
  select count(*) into n from public.training_attendance
   where training_id = new.training_id and status = 'aanwezig' and player_id <> new.player_id;
  if n >= mx then
    raise exception 'Dit moment zit vol (maximaal % aanmeldingen)', mx;
  end if;
  return new;
end;
$$;

drop trigger if exists training_attendance_full on public.training_attendance;
create trigger training_attendance_full before insert or update on public.training_attendance
for each row execute function public.check_training_full();
