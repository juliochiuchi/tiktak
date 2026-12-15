-- Notas fixas (sempre disponiveis, independentes de dia ou data).
-- Execute manualmente no SQL Editor do Supabase.

-- Pastas de notas fixas (agrupam as notas em uma arvore de navegacao).
create table if not exists public.fixed_note_folders (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.fixed_note_folders enable row level security;

drop policy if exists "fixed_note_folders_full_access" on public.fixed_note_folders;
create policy "fixed_note_folders_full_access"
  on public.fixed_note_folders
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Notas fixas.
create table if not exists public.fixed_notes (
  id text primary key,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ajuste da tabela existente: pasta a qual a nota pertence e hashtags.
alter table public.fixed_notes
  add column if not exists folder_id text references public.fixed_note_folders(id) on delete set null,
  add column if not exists hashtags text not null default '';

create index if not exists fixed_notes_folder_id_idx on public.fixed_notes (folder_id);

alter table public.fixed_notes enable row level security;

drop policy if exists "fixed_notes_full_access" on public.fixed_notes;
create policy "fixed_notes_full_access"
  on public.fixed_notes
  for all
  to anon, authenticated
  using (true)
  with check (true);
