-- KrasApp: uitleg per schema-onderdeel en voorbeeldtekst voor de notitie.
-- Draai in de Supabase SQL Editor (veilig om opnieuw te draaien).
alter table public.schema_items add column if not exists hint text not null default '';
alter table public.schemas      add column if not exists note_hint text not null default '';
