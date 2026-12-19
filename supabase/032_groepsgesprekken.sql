-- KrasApp: groepsgesprekken en gesprekken verwijderen. Uitvoeren na 006. Veilig om opnieuw te draaien.
-- Supabase: SQL Editor > New query > plakken > Run.

-- 1. "Alleen voor mij verwijderen": per deelnemer onthouden wanneer het gesprek is leeggemaakt.
alter table public.conversation_participants add column if not exists cleared_at timestamptz;

-- 2. "Voor iedereen verwijderen": elke deelnemer mag het hele gesprek verwijderen (berichten en deelnemers gaan mee).
drop policy if exists "gesprek verwijderen" on public.conversations;
create policy "gesprek verwijderen" on public.conversations for delete to authenticated
using (public.is_participant(id) and public.is_active());

-- 3. Mensen toevoegen aan een bestaand groepsgesprek (alleen door een deelnemer; alleen mensen die je mag berichten).
create or replace function public.add_conversation_participants(p_conv uuid, p_users uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not (public.is_active() and public.is_participant(p_conv)) then
    raise exception 'Geen toegang tot dit gesprek';
  end if;
  if not exists (select 1 from public.conversations where id = p_conv and is_group) then
    raise exception 'Dit is geen groepsgesprek';
  end if;
  foreach u in array p_users loop
    if u <> auth.uid() and not public.can_message(auth.uid(), u) then
      raise exception 'Je mag deze persoon niet toevoegen';
    end if;
    insert into public.conversation_participants (conversation_id, user_id) values (p_conv, u) on conflict do nothing;
  end loop;
end;
$$;
revoke all on function public.add_conversation_participants(uuid, uuid[]) from public, anon;
grant execute on function public.add_conversation_participants(uuid, uuid[]) to authenticated;

-- 4. Realtime: ook verwijderde gesprekken direct bij anderen verversen.
do $$ begin
  begin alter publication supabase_realtime add table public.conversations; exception when others then null; end;
end $$;
