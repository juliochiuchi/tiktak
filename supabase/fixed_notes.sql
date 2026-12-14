-- Notas fixas (sempre disponiveis, independentes de dia ou data).
-- Execute manualmente no SQL Editor do Supabase.

create table if not exists public.fixed_notes (
  id text primary key,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.fixed_notes enable row level security;

drop policy if exists "fixed_notes_full_access" on public.fixed_notes;
create policy "fixed_notes_full_access"
  on public.fixed_notes
  for all
  to anon, authenticated
  using (true)
  with check (true);
