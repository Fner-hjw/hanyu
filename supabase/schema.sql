-- Run in the Supabase SQL editor (Project → SQL Editor → New query). Safe to run again: every
-- statement checks what already exists, so re-running it on an existing project only adds what's new.
create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

drop policy if exists "read own progress" on public.progress;
create policy "read own progress"   on public.progress for select using (auth.uid() = user_id);
drop policy if exists "insert own progress" on public.progress;
create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
drop policy if exists "update own progress" on public.progress;
create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own progress" on public.progress;
create policy "delete own progress" on public.progress for delete using (auth.uid() = user_id);

-- Lets a signed-in user delete their own account from the app (Account → Delete account).
-- Removing the auth user also removes their progress row (on delete cascade).
create or replace function public.delete_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Caps each user's saved progress (stored, compressed size) so nobody can fill the database.
-- A learner with every HSK word in review stays far below this.
alter table public.progress drop constraint if exists progress_size;
alter table public.progress add constraint progress_size check (pg_column_size(data) < 5000000);

-- ---------------------------------------------------------------------------------------------
-- Incremental sync (Hanyu Easy 2026-11 and later). Progress is stored in chunks so a sync only
-- uploads what changed. Run this block once; until then the app keeps using the table above.
create table if not exists public.progress_chunks (
  user_id    uuid not null references auth.users (id) on delete cascade,
  key        text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index if not exists progress_chunks_user_updated on public.progress_chunks (user_id, updated_at);

alter table public.progress_chunks enable row level security;
drop policy if exists "read own chunks" on public.progress_chunks;
create policy "read own chunks" on public.progress_chunks for select using (auth.uid() = user_id);
drop policy if exists "insert own chunks" on public.progress_chunks;
create policy "insert own chunks" on public.progress_chunks for insert with check (auth.uid() = user_id);
drop policy if exists "update own chunks" on public.progress_chunks;
create policy "update own chunks" on public.progress_chunks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own chunks" on public.progress_chunks;
create policy "delete own chunks" on public.progress_chunks for delete using (auth.uid() = user_id);

-- the server's clock decides what "changed since the last pull" means
create or replace function public.touch_progress_chunk() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists progress_chunks_touch on public.progress_chunks;
create trigger progress_chunks_touch before insert or update on public.progress_chunks
  for each row execute function public.touch_progress_chunk();

-- limits: no chunk over 1 MB, a sane number of chunks per user
alter table public.progress_chunks drop constraint if exists progress_chunk_size;
alter table public.progress_chunks add constraint progress_chunk_size check (pg_column_size(data) < 1000000 and length(key) <= 40);

-- ---------------------------------------------------------------------------------------------
-- Shared decks and classes (Hanyu Easy 2026-11 and later). Run this block once to enable
-- "Classes & shared decks". Nothing here exposes anyone's progress except the small summary a
-- class member's app shares with that class's teacher.

-- Word lists anyone can open by link (code), only the owner can change.
create table if not exists public.decks (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references auth.users (id) on delete cascade,
  code        text not null unique,
  title       text not null check (length(title) between 1 and 80),
  description text not null default '' check (length(description) <= 500),
  words       jsonb not null check (jsonb_typeof(words) = 'array' and jsonb_array_length(words) <= 1000 and pg_column_size(words) < 500000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.decks enable row level security;
drop policy if exists "owner manages decks" on public.decks;
create policy "owner manages decks" on public.decks for all using (auth.uid() = owner) with check (auth.uid() = owner);

-- Opening a shared deck by its code (no listing of other people's decks).
create or replace function public.get_deck(deck_code text)
returns table (code text, title text, description text, words jsonb, updated_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select d.code, d.title, d.description, d.words, d.updated_at from public.decks d where d.code = deck_code;
$$;
revoke execute on function public.get_deck(text) from public;
grant execute on function public.get_deck(text) to anon, authenticated;

create table if not exists public.classes (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null references auth.users (id) on delete cascade,
  name       text not null check (length(name) between 1 and 80),
  join_code  text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.class_members (
  class_id     uuid not null references public.classes (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 60),
  joined_at    timestamptz not null default now(),
  primary key (class_id, user_id)
);
create table if not exists public.class_assignments (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id) on delete cascade,
  kind       text not null check (kind in ('deck', 'unit')),
  ref        text not null check (length(ref) <= 40),
  title      text not null check (length(title) between 1 and 120),
  due        date,
  created_at timestamptz not null default now()
);
-- what a member's app shares with the teacher: a small summary, never the full progress
create table if not exists public.member_stats (
  class_id   uuid not null references public.classes (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  stats      jsonb not null check (pg_column_size(stats) < 20000),
  updated_at timestamptz not null default now(),
  primary key (class_id, user_id)
);

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.class_assignments enable row level security;
alter table public.member_stats enable row level security;

-- membership test that doesn't trip over row-level security on class_members itself
create or replace function public.is_class_member(cid uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.class_members m where m.class_id = cid and m.user_id = auth.uid());
$$;
create or replace function public.is_class_owner(cid uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.classes c where c.id = cid and c.owner = auth.uid());
$$;
revoke execute on function public.is_class_member(uuid), public.is_class_owner(uuid) from public;
grant execute on function public.is_class_member(uuid), public.is_class_owner(uuid) to authenticated;

drop policy if exists "teacher manages class" on public.classes;
create policy "teacher manages class" on public.classes for all using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "members see their class" on public.classes;
create policy "members see their class" on public.classes for select using (public.is_class_member(id));

drop policy if exists "teacher sees members" on public.class_members;
create policy "teacher sees members" on public.class_members for select using (public.is_class_owner(class_id));
drop policy if exists "teacher removes members" on public.class_members;
create policy "teacher removes members" on public.class_members for delete using (public.is_class_owner(class_id));
drop policy if exists "member sees own row" on public.class_members;
create policy "member sees own row" on public.class_members for select using (auth.uid() = user_id);
drop policy if exists "member leaves" on public.class_members;
create policy "member leaves" on public.class_members for delete using (auth.uid() = user_id);

drop policy if exists "teacher manages assignments" on public.class_assignments;
create policy "teacher manages assignments" on public.class_assignments for all using (public.is_class_owner(class_id)) with check (public.is_class_owner(class_id));
drop policy if exists "members see assignments" on public.class_assignments;
create policy "members see assignments" on public.class_assignments for select using (public.is_class_member(class_id));

drop policy if exists "member writes own stats" on public.member_stats;
create policy "member writes own stats" on public.member_stats for all using (auth.uid() = user_id and public.is_class_member(class_id)) with check (auth.uid() = user_id and public.is_class_member(class_id));
drop policy if exists "teacher reads stats" on public.member_stats;
create policy "teacher reads stats" on public.member_stats for select using (public.is_class_owner(class_id));

-- joining by code: the only way into a class
create or replace function public.join_class(code text, name text)
returns table (id uuid, class_name text)
language plpgsql security definer set search_path = '' as $$
declare c public.classes;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into c from public.classes where join_code = upper(trim(code));
  if not found then raise exception 'no class with that code'; end if;
  if (select count(*) from public.class_members where class_id = c.id) >= 200 then raise exception 'this class is full'; end if;
  insert into public.class_members (class_id, user_id, display_name) values (c.id, auth.uid(), left(trim(name), 60))
    on conflict (class_id, user_id) do update set display_name = excluded.display_name;
  return query select c.id, c.name;
end $$;
revoke execute on function public.join_class(text, text) from public, anon;
grant execute on function public.join_class(text, text) to authenticated;
