-- KrasApp: AI-assistent. Hier alleen voor de coördinator; 029 zet hem open voor de hele staf.
-- Draai je dit bestand opnieuw, draai dan daarna ook 028 en 029 opnieuw.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

-- Wie mag de assistent gebruiken? Later uitbreiden naar trainers? Pas dan alleen deze functie aan, bijvoorbeeld:
--   select public.has_role('coordinator') or public.has_role('trainer');
create or replace function public.can_use_assistant()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('coordinator');
$$;
revoke all on function public.can_use_assistant() from public, anon;
grant execute on function public.can_use_assistant() to authenticated;

-- 1. Beleidsstukken van de club, waar de assistent zijn antwoorden op baseert
create table if not exists public.club_documents (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(trim(title)) between 1 and 200),
  content    text not null check (length(trim(content)) between 1 and 150000),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.club_documents enable row level security;
grant select, insert, update, delete on public.club_documents to authenticated;
grant all on public.club_documents to service_role;

drop policy if exists "beleid zien" on public.club_documents;
create policy "beleid zien" on public.club_documents for select to authenticated using (public.can_use_assistant());
drop policy if exists "beleid toevoegen" on public.club_documents;
create policy "beleid toevoegen" on public.club_documents for insert to authenticated with check (public.is_coordinator());
drop policy if exists "beleid wijzigen" on public.club_documents;
create policy "beleid wijzigen" on public.club_documents for update to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
drop policy if exists "beleid verwijderen" on public.club_documents;
create policy "beleid verwijderen" on public.club_documents for delete to authenticated using (public.is_coordinator());

-- 2. Teller per persoon per dag. Alleen het aantal vragen, niet de inhoud.
create table if not exists public.assistant_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day     date not null,
  count   int  not null default 0,
  primary key (user_id, day)
);
alter table public.assistant_usage enable row level security;
-- Geen policies: de app kan hier niet bij, alleen de functie hieronder.
revoke all on public.assistant_usage from anon, authenticated;

-- 3. Controle vóór elke vraag: mag deze persoon de assistent gebruiken, en is de daglimiet nog niet bereikt?
create or replace function public.assistant_start()
returns text language plpgsql security definer set search_path = public as $$
declare
  daglimiet constant int := 50;
  n int;
begin
  if auth.uid() is null or not public.can_use_assistant() then return 'geen_toegang'; end if;
  insert into public.assistant_usage as a (user_id, day, count)
  values (auth.uid(), (now() at time zone 'Europe/Amsterdam')::date, 1)
  on conflict (user_id, day) do update set count = a.count + 1 where a.count < daglimiet
  returning a.count into n;
  return case when n is null then 'limiet' else 'ok' end;
end;
$$;
revoke all on function public.assistant_start() from public, anon;
grant execute on function public.assistant_start() to authenticated;
