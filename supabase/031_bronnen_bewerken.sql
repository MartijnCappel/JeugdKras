-- KrasApp: bronnen bewerken. Draai na 030 (veilig om opnieuw te draaien).
-- Bewerken mag wie ook mag verwijderen: je eigen documenten, of alles als coördinator.
-- Verplaatsen naar een ander onderwerp kan alleen naar een onderwerp waar je zelf aan mag toevoegen.

drop policy if exists "bronnen wijzigen" on public.club_documents;
create policy "bronnen wijzigen" on public.club_documents for update to authenticated
  using (public.is_coordinator() or (created_by = auth.uid() and public.can_edit_documents(category)))
  with check (public.can_edit_documents(category) and (public.is_coordinator() or created_by = auth.uid()));

-- Alleen titel, tekst en onderwerp kunnen worden gewijzigd, niet wie het heeft toegevoegd of wanneer.
revoke update on public.club_documents from authenticated;
grant update (title, content, category) on public.club_documents to authenticated;
