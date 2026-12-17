-- KrasApp: bronnen in drie groepen, met eigen rechten per groep. Draai na 027 in de SQL Editor (veilig om opnieuw te draaien).
--   beleid        : coördinator
--   oefenstof     : coördinator, trainer, specialist
--   specialisatie : coördinator, specialist
-- Bestaande documenten komen in de groep beleid.

alter table public.club_documents add column if not exists category text not null default 'beleid';
alter table public.club_documents drop constraint if exists club_documents_category_check;
alter table public.club_documents add constraint club_documents_category_check check (category in ('beleid', 'oefenstof', 'specialisatie'));
-- Begin van de tekst, zodat de assistent kan kiezen welk document hij moet lezen zonder alles op te halen.
alter table public.club_documents add column if not exists intro text generated always as (left(content, 200)) stored;

create or replace function public.can_edit_documents(cat text)
returns boolean language sql stable security definer set search_path = public as $$
  select case cat
    when 'beleid'        then public.has_role('coordinator')
    when 'oefenstof'     then public.has_role('coordinator') or public.has_role('trainer') or public.has_role('specialist')
    when 'specialisatie' then public.has_role('coordinator') or public.has_role('specialist')
    else false
  end;
$$;
revoke all on function public.can_edit_documents(text) from public, anon;
grant execute on function public.can_edit_documents(text) to authenticated;

drop policy if exists "beleid zien" on public.club_documents;
drop policy if exists "beleid toevoegen" on public.club_documents;
drop policy if exists "beleid wijzigen" on public.club_documents;
drop policy if exists "beleid verwijderen" on public.club_documents;

-- Zien: de groepen waar je zelf aan mag toevoegen. Beleid ook voor wie de assistent mag gebruiken.
drop policy if exists "bronnen zien" on public.club_documents;
create policy "bronnen zien" on public.club_documents for select to authenticated
  using (public.can_edit_documents(category) or (category = 'beleid' and public.can_use_assistant()));
drop policy if exists "bronnen toevoegen" on public.club_documents;
create policy "bronnen toevoegen" on public.club_documents for insert to authenticated
  with check (public.can_edit_documents(category) and created_by = auth.uid());
drop policy if exists "bronnen wijzigen" on public.club_documents;
create policy "bronnen wijzigen" on public.club_documents for update to authenticated
  using (public.is_coordinator()) with check (public.is_coordinator());
-- Verwijderen: je eigen documenten. De coördinator mag alles verwijderen.
drop policy if exists "bronnen verwijderen" on public.club_documents;
create policy "bronnen verwijderen" on public.club_documents for delete to authenticated
  using (public.is_coordinator() or (created_by = auth.uid() and public.can_edit_documents(category)));
