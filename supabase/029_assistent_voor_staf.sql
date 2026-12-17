-- KrasApp: de AI-assistent ook voor trainer, begeleider en specialist. Draai na 028 in de SQL Editor (veilig om opnieuw te draaien).

create or replace function public.can_use_assistant()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff(); -- coördinator, trainer, begeleider, specialist
$$;
revoke all on function public.can_use_assistant() from public, anon;
grant execute on function public.can_use_assistant() to authenticated;

-- De assistent leest met de rechten van de gebruiker. Daarom mag alle staf beleid en oefenstof lezen.
-- Specialisatie blijft voor coördinator en specialist. Wie mag toevoegen, verandert niet (028).
drop policy if exists "bronnen zien" on public.club_documents;
create policy "bronnen zien" on public.club_documents for select to authenticated
  using (public.can_edit_documents(category) or (category in ('beleid', 'oefenstof') and public.can_use_assistant()));
