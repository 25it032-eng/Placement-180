-- Run this in Supabase SQL Editor before using the app.
create table if not exists public.daily_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  day integer not null check (day between 1 and 180),
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_progress enable row level security;
create policy "Users can read their own progress" on public.daily_progress
  for select using (auth.uid() = user_id);
create policy "Users can insert their own progress" on public.daily_progress
  for insert with check (auth.uid() = user_id);
create policy "Users can update their own progress" on public.daily_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
