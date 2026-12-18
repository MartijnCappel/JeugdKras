-- Categorieën (tags) bij trainingopzetten
alter table public.training_plans add column if not exists categories text[] not null default '{}';
