-- Link do Jira nas tarefas (tabela task_entries).
-- Execute manualmente no SQL Editor do Supabase.

alter table public.task_entries
  add column if not exists jira_url text not null default '';
