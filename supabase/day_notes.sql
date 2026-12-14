-- Notas/anotacoes do dia (workday).
-- Execute manualmente no SQL Editor do Supabase.

create table if not exists public.day_notes (
  id text primary key,
  entry_date date not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint day_notes_entry_date_key unique (entry_date)
);

alter table public.day_notes enable row level security;

drop policy if exists "day_notes_full_access" on public.day_notes;
create policy "day_notes_full_access"
  on public.day_notes
  for all
  to anon, authenticated
  using (true)
  with check (true);
