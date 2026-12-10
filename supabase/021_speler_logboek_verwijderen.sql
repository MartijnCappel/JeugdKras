-- KrasApp: een speler mag logboekregels die hij zelf heeft gemaakt verwijderen.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).

drop policy if exists "logboek verwijderen" on public.logbook;
create policy "logboek verwijderen" on public.logbook for delete to authenticated
using (
  (
    (public.has_role('trainer') or public.has_role('begeleider') or public.has_role('specialist'))
    and player_id is not null
    and public.can_see_log(staff_only, player_id)
  )
  or (author_id = auth.uid() and player_id is not null and public.is_my_player(player_id))
  or (author_id = auth.uid() and staff_id = auth.uid())
);
