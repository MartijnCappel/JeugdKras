-- KrasApp: vierde groep bronnen, NHV (documenten van het Nederlands Handbal Verbond). Draai na 029 (veilig om opnieuw te draaien).
--   nhv : toevoegen door de coördinator, lezen door alle staf

alter table public.club_documents drop constraint if exists club_documents_category_check;
alter table public.club_documents add constraint club_documents_category_check check (category in ('beleid', 'oefenstof', 'specialisatie', 'nhv'));

create or replace function public.can_edit_documents(cat text)
returns boolean language sql stable security definer set search_path = public as $$
  select case cat
    when 'beleid'        then public.has_role('coordinator')
    when 'nhv'           then public.has_role('coordinator')
    when 'oefenstof'     then public.has_role('coordinator') or public.has_role('trainer') or public.has_role('specialist')
    when 'specialisatie' then public.has_role('coordinator') or public.has_role('specialist')
    else false
  end;
$$;
revoke all on function public.can_edit_documents(text) from public, anon;
grant execute on function public.can_edit_documents(text) to authenticated;

drop policy if exists "bronnen zien" on public.club_documents;
create policy "bronnen zien" on public.club_documents for select to authenticated
  using (public.can_edit_documents(category) or (category in ('beleid', 'oefenstof', 'nhv') and public.can_use_assistant()));
