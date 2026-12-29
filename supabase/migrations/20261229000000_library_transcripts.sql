create table if not exists public.library_transcripts (
  id text primary key,
  kind text not null check (kind in ('podcast','video')),
  segments jsonb not null,
  quiz jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.library_transcripts enable row level security;
revoke all on public.library_transcripts from anon, authenticated;
