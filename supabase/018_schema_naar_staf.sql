-- KrasApp: een schema kan ook naar stafleden gestuurd worden.
-- Een stafmedewerker vult het schema zelf in, net als een speler.
-- Draai in de Supabase SQL Editor (na 001 t/m 017).

create table if not exists public.schema_staff (
  schema_id uuid not null references public.schemas(id) on delete cascade,
  staff_id  uuid not null references public.profiles(id) on delete cascade,
  primary key (schema_id, staff_id)
);
alter table public.schema_staff enable row level security;
grant select, insert, update, delete on public.schema_staff to authenticated, service_role;

-- Logboek: een regel hoort bij een speler of bij een stafmedewerker
alter table public.logbook alter column player_id drop not null;
alter table public.logbook add column if not exists staff_id uuid references public.profiles(id) on delete cascade;
alter table public.logbook drop constraint if exists logbook_speler_of_staf;
alter table public.logbook add constraint logbook_speler_of_staf check (player_id is not null or staff_id is not null);

-- Ontvangers zien het schema
create or replace function public.can_see_schema(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active() and (
    public.has_role('coordinator')
    or exists (select 1 from public.schemas s where s.id = sid and s.specialist_id = auth.uid() and public.is_staff())
    or exists (
      select 1 from public.schema_players sp
      join public.players p on p.id = sp.player_id
      where sp.schema_id = sid and p.user_id = auth.uid()
    )
    or exists (select 1 from public.schema_staff ss where ss.schema_id = sid and ss.staff_id = auth.uid())
  );
$$;

drop policy if exists "schemastaf zien" on public.schema_staff;
create policy "schemastaf zien" on public.schema_staff for select to authenticated
using (public.is_active() and (staff_id = auth.uid() or public.owns_schema(schema_id)));

drop policy if exists "schemastaf beheren" on public.schema_staff;
create policy "schemastaf beheren" on public.schema_staff for all to authenticated
using (public.owns_schema(schema_id))
with check (public.owns_schema(schema_id) and public.is_staff());

-- Logboek zien: ook de eigen schema-invulling van een stafmedewerker
drop policy if exists "logboek zien" on public.logbook;
create policy "logboek zien" on public.logbook for select to authenticated
using (
  (player_id is not null and public.can_see_log(staff_only, player_id))
  or (not staff_only and schema_id is not null and public.owns_schema(schema_id))
  or (staff_id is not null and staff_id = auth.uid())
);

-- Logboek schrijven: een stafmedewerker mag zijn eigen schema-invulling toevoegen
drop policy if exists "logboek schrijven" on public.logbook;
create policy "logboek schrijven" on public.logbook for insert to authenticated
with check (
  public.is_active() and author_id = auth.uid()
  and (
    (player_id is not null
      and public.can_access_player(player_id)
      and (not staff_only or (
            (public.has_role('coordinator') or public.has_role('trainer') or public.has_role('specialist'))
            and public.can_see_log(true, player_id))))
    or (player_id is null and staff_id = auth.uid() and not staff_only
        and schema_id is not null
        and exists (select 1 from public.schema_staff ss where ss.schema_id = logbook.schema_id and ss.staff_id = auth.uid()))
  )
);

do $$
begin
  begin alter publication supabase_realtime add table public.schema_staff; exception when others then null; end;
end $$;
