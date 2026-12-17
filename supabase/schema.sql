-- ============================================================
-- 轻阅社区 · 数据表结构（与恒擎云共用同一 Supabase 项目）
-- 执行：Supabase Dashboard → SQL Editor，或 python3 scripts/setup_supabase.py
-- 恒擎云表格约定：snake_case 表名、无统一前缀；RPC 用动词短语。
-- 本项目沿用同样约定，表名加 writing_ 前缀者除外（保持可读）。
-- ============================================================

-- ---------- 1. 社区用户档案（与恒擎云 profiles 通过 auth_id 关联） ----------
create table if not exists public.writing_profiles (
  id            uuid primary key default gen_random_uuid(),
  auth_id       uuid unique not null references auth.users(id) on delete cascade,
  hengqing_uid  text,
  nickname      text not null default '新同学',
  level         text default '轻阅同学',
  avatar_grad   text default 'linear-gradient(140deg,#2563eb,#a78bfa)',
  bio           text,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- ---------- 2. 作品（可单篇，也可连载） ----------
create table if not exists public.stories (
  id              uuid primary key default gen_random_uuid(),
  author_auth_id  uuid references auth.users(id) on delete set null,
  author_name     text not null,
  author_uid      text,
  author_grad     text default 'linear-gradient(140deg,#2563eb,#a78bfa)',
  title           text not null,
  excerpt         text,
  body            text,
  tags            text[] default '{}',
  status          text not null default 'live' check (status in ('live','done')),
  total_chapters  int  not null default 1,
  cur_chapters    int  not null default 1,
  next_chapter    text,
  next_update_at  timestamptz,
  words           int default 0,
  like_count      int default 0,
  comment_count   int default 0,
  follow_count    int default 0,
  created_at      timestamptz default now()
);
create index if not exists stories_created_idx on public.stories (created_at desc);
create index if not exists stories_author_idx  on public.stories (author_auth_id);

-- ---------- 3. 章节（连载的每一章） ----------
create table if not exists public.story_chapters (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid not null references public.stories(id) on delete cascade,
  idx           int not null,
  title         text not null,
  content       text,
  words         int default 0,
  published     boolean default true,
  published_at  timestamptz default now(),
  created_at    timestamptz default now(),
  unique (story_id, idx)
);

-- ---------- 4. 追更 ----------
create table if not exists public.story_follows (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid not null references public.stories(id) on delete cascade,
  user_auth_id  uuid not null references auth.users(id) on delete cascade,
  created_at    timestamptz default now(),
  unique (story_id, user_auth_id)
);

-- ---------- 5. 点赞 ----------
create table if not exists public.story_likes (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid not null references public.stories(id) on delete cascade,
  user_auth_id  uuid not null references auth.users(id) on delete cascade,
  created_at    timestamptz default now(),
  unique (story_id, user_auth_id)
);

-- ---------- 6. 留言 ----------
create table if not exists public.story_comments (
  id              uuid primary key default gen_random_uuid(),
  story_id        uuid not null references public.stories(id) on delete cascade,
  chapter_id      uuid references public.story_chapters(id) on delete set null,
  author_auth_id  uuid references auth.users(id) on delete set null,
  author_name     text not null,
  author_grad     text default 'linear-gradient(140deg,#2563eb,#a78bfa)',
  content         text not null,
  like_count      int default 0,
  created_at      timestamptz default now()
);
create index if not exists comments_story_idx on public.story_comments (story_id, created_at);

-- ============================================================
-- RLS：读公开、写仅限本人
-- ============================================================
alter table public.writing_profiles enable row level security;
alter table public.stories           enable row level security;
alter table public.story_chapters    enable row level security;
alter table public.story_follows     enable row level security;
alter table public.story_likes       enable row level security;
alter table public.story_comments    enable row level security;

drop policy if exists "wp_read" on public.writing_profiles;
create policy "wp_read" on public.writing_profiles for select to authenticated using (true);
drop policy if exists "wp_write" on public.writing_profiles;
create policy "wp_write" on public.writing_profiles for insert to authenticated with check (auth.uid() = auth_id);
drop policy if exists "wp_update" on public.writing_profiles;
create policy "wp_update" on public.writing_profiles for update to authenticated using (auth.uid() = auth_id);
drop policy if exists "wp_delete" on public.writing_profiles;
create policy "wp_delete" on public.writing_profiles for delete to authenticated using (auth.uid() = auth_id);

drop policy if exists "st_read" on public.stories;
create policy "st_read" on public.stories for select to anon, authenticated using (true);
drop policy if exists "st_insert" on public.stories;
create policy "st_insert" on public.stories for insert to authenticated with check (auth.uid() = author_auth_id);
drop policy if exists "st_update" on public.stories;
create policy "st_update" on public.stories for update to authenticated using (auth.uid() = author_auth_id);
drop policy if exists "st_delete" on public.stories;
create policy "st_delete" on public.stories for delete to authenticated using (auth.uid() = author_auth_id);

drop policy if exists "ch_read" on public.story_chapters;
create policy "ch_read" on public.story_chapters for select to anon, authenticated using (true);
drop policy if exists "ch_insert" on public.story_chapters;
create policy "ch_insert" on public.story_chapters for insert to authenticated
  with check (exists (select 1 from public.stories s where s.id = story_id and s.author_auth_id = auth.uid()));
drop policy if exists "ch_update" on public.story_chapters;
create policy "ch_update" on public.story_chapters for update to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and s.author_auth_id = auth.uid()));
drop policy if exists "ch_delete" on public.story_chapters;
create policy "ch_delete" on public.story_chapters for delete to authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and s.author_auth_id = auth.uid()));

drop policy if exists "fo_read" on public.story_follows;
create policy "fo_read" on public.story_follows for select to anon, authenticated using (true);
drop policy if exists "fo_insert" on public.story_follows;
create policy "fo_insert" on public.story_follows for insert to authenticated with check (auth.uid() = user_auth_id);
drop policy if exists "fo_delete" on public.story_follows;
create policy "fo_delete" on public.story_follows for delete to authenticated using (auth.uid() = user_auth_id);

drop policy if exists "lk_read" on public.story_likes;
create policy "lk_read" on public.story_likes for select to anon, authenticated using (true);
drop policy if exists "lk_insert" on public.story_likes;
create policy "lk_insert" on public.story_likes for insert to authenticated with check (auth.uid() = user_auth_id);
drop policy if exists "lk_delete" on public.story_likes;
create policy "lk_delete" on public.story_likes for delete to authenticated using (auth.uid() = user_auth_id);

drop policy if exists "cm_read" on public.story_comments;
create policy "cm_read" on public.story_comments for select to anon, authenticated using (true);
drop policy if exists "cm_insert" on public.story_comments;
create policy "cm_insert" on public.story_comments for insert to authenticated with check (auth.uid() = author_auth_id);
drop policy if exists "cm_delete" on public.story_comments;
create policy "cm_delete" on public.story_comments for delete to authenticated using (auth.uid() = author_auth_id);

-- 只授权本项目的 6 张表，不影响恒擎云原有的 profiles / posts 等表
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.writing_profiles, public.stories,
  public.story_chapters, public.story_follows, public.story_likes, public.story_comments
  to anon, authenticated;

-- ============================================================
-- 计数触发器：追更数 / 点赞数 / 评论数 / 已更章节数自动维护
-- ============================================================
create or replace function public.bump_story_stat(p_story_id uuid, p_col text, p_delta int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_col = 'follow_count' then
    update public.stories set follow_count = greatest(follow_count + p_delta, 0) where id = p_story_id;
  elsif p_col = 'like_count' then
    update public.stories set like_count = greatest(like_count + p_delta, 0) where id = p_story_id;
  elsif p_col = 'comment_count' then
    update public.stories set comment_count = greatest(comment_count + p_delta, 0) where id = p_story_id;
  end if;
end $$;

create or replace function public.on_follow_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.bump_story_stat(new.story_id, 'follow_count', 1);
  else
    perform public.bump_story_stat(old.story_id, 'follow_count', -1);
  end if;
  return null;
end $$;
drop trigger if exists trg_follow_stat on public.story_follows;
create trigger trg_follow_stat after insert or delete on public.story_follows
for each row execute function public.on_follow_change();

create or replace function public.on_like_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.bump_story_stat(new.story_id, 'like_count', 1);
  else
    perform public.bump_story_stat(old.story_id, 'like_count', -1);
  end if;
  return null;
end $$;
drop trigger if exists trg_like_stat on public.story_likes;
create trigger trg_like_stat after insert or delete on public.story_likes
for each row execute function public.on_like_change();

create or replace function public.on_comment_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.bump_story_stat(new.story_id, 'comment_count', 1);
  else
    perform public.bump_story_stat(old.story_id, 'comment_count', -1);
  end if;
  return null;
end $$;
drop trigger if exists trg_comment_stat on public.story_comments;
create trigger trg_comment_stat after insert or delete on public.story_comments
for each row execute function public.on_comment_change();

-- 章节变化只重算「已更章节数」，总章节数保留作者声明值（连载规划）
create or replace function public.on_chapter_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_story uuid := coalesce(new.story_id, old.story_id);
begin
  update public.stories s
     set cur_chapters = (select count(*) from public.story_chapters c where c.story_id = v_story and c.published)
   where s.id = v_story;
  return null;
end $$;
drop trigger if exists trg_chapter_stat on public.story_chapters;
create trigger trg_chapter_stat after insert or update or delete on public.story_chapters
for each row execute function public.on_chapter_change();
