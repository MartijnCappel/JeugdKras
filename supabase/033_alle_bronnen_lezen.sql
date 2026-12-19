-- KrasApp: alle staf (coördinator, trainer, begeleider, specialist) kan alle bronnen lezen,
-- zodat de assistent ze voor iedereen gebruikt. Wie mag toevoegen of bewerken, verandert niet (030, 031).
-- Draai na 031 (veilig om opnieuw te draaien).
drop policy if exists "bronnen zien" on public.club_documents;
create policy "bronnen zien" on public.club_documents for select to authenticated
  using (public.can_edit_documents(category) or public.can_use_assistant());
