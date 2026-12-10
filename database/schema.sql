-- Apply in the Supabase SQL editor when the persistence milestone is enabled.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  status text not null check (status in ('finished')),
  winner_id uuid references public.profiles(id) on delete set null,
  rounds_played integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz not null default now()
);

create table if not exists public.match_players (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0 check (score >= 0),
  primary key (match_id, player_id)
);

alter table public.profiles enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;

create policy "Profiles are readable by authenticated users"
  on public.profiles for select to authenticated using (true);
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Finished matches are readable by authenticated users"
  on public.matches for select to authenticated using (true);
create policy "Match players are readable by authenticated users"
  on public.match_players for select to authenticated using (true);

-- Server-side writes should use a service-role key kept only on the server.
-- Do not add a service-role key to VITE_* variables or browser code.
