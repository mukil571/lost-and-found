-- =====================================================================
-- Campus Lost & Found — Supabase schema, security policies and storage
-- Run this once in your Supabase project: Dashboard → SQL Editor → New query
-- → paste the whole file → Run. It is safe to run again.
-- =====================================================================

-- ---------- Tables ----------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  email       text not null,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);

create table if not exists public.items (
  id                     uuid primary key default gen_random_uuid(),
  type                   text not null check (type in ('lost', 'found')),
  title                  text not null check (char_length(title) between 1 and 100),
  description            text not null default '' check (char_length(description) <= 1000),
  category               text not null,
  location               text not null,
  date                   date not null,
  verification_question  text not null default '' check (char_length(verification_question) <= 200),
  photo_url              text not null default '',
  photo_path             text not null default '',
  at_office              boolean not null default false,
  status                 text not null default 'open' check (status in ('open', 'claimed', 'returned', 'removed')),
  owner_id               uuid not null references public.profiles (id) on delete cascade,
  owner_name             text not null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz,
  returned_at            timestamptz
);
create index if not exists items_status_type_created on public.items (status, type, created_at desc);
create index if not exists items_owner on public.items (owner_id);

create table if not exists public.claims (
  id             uuid primary key default gen_random_uuid(),
  item_id        uuid not null references public.items (id) on delete cascade,
  item_title     text not null,
  item_type      text not null check (item_type in ('lost', 'found')),
  question       text not null default '',
  answer         text not null check (char_length(answer) between 1 and 1000),
  claimant_id    uuid not null references public.profiles (id) on delete cascade,
  claimant_name  text not null,
  poster_id      uuid not null references public.profiles (id) on delete cascade,
  poster_name    text not null,
  status         text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz,
  unique (item_id, claimant_id)              -- one claim per person per item
);
create index if not exists claims_poster on public.claims (poster_id);
create index if not exists claims_claimant on public.claims (claimant_id);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  claim_id     uuid not null references public.claims (id) on delete cascade,
  sender_id    uuid not null references public.profiles (id) on delete cascade,
  sender_name  text not null,
  text         text not null check (char_length(text) between 1 and 1000),
  created_at   timestamptz not null default now()
);
create index if not exists messages_claim on public.messages (claim_id, created_at);

create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.items (id) on delete cascade,
  item_title   text not null,
  reporter_id  uuid not null references public.profiles (id) on delete cascade,
  reason       text not null check (char_length(reason) between 1 and 200),
  created_at   timestamptz not null default now()
);

-- ---------- Helpers ----------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New sign-ups get a profile automatically (name comes from the sign-up form).
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id,
          left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)), 60),
          new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users can't promote themselves; only admins change roles.
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and auth.uid() is not null then
    raise exception 'Only admins can change roles';
  end if;
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;
  return new;
end;
$$;
drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Owners can edit their post and move it between open / claimed / returned,
-- but can't change ownership, un-remove it, or flip the security-office flag.
create or replace function public.guard_item_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null then
    if old.status = 'removed' then raise exception 'This post was removed by an admin'; end if;
    if new.status = 'removed' then raise exception 'Only admins can remove posts'; end if;
    if new.at_office is distinct from old.at_office then raise exception 'Only admins can change the office flag'; end if;
  end if;
  new.owner_id := old.owner_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  if new.status = 'returned' and old.status is distinct from 'returned' then new.returned_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists guard_item_update on public.items;
create trigger guard_item_update before update on public.items
  for each row execute function public.guard_item_update();

-- Posters may only change a claim's status.
create or replace function public.guard_claim_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.item_id, new.item_title, new.item_type, new.question, new.answer, new.claimant_id,
      new.claimant_name, new.poster_id, new.poster_name, new.created_at)
     is distinct from
     (old.item_id, old.item_title, old.item_type, old.question, old.answer, old.claimant_id,
      old.claimant_name, old.poster_id, old.poster_name, old.created_at) then
    raise exception 'Only the claim status can be changed';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists guard_claim_update on public.claims;
create trigger guard_claim_update before update on public.claims
  for each row execute function public.guard_claim_update();

-- ---------- API access ----------
-- Newer Supabase projects don't expose new tables to the API automatically.
-- These grants open the doors; the Row Level Security policies below decide
-- which rows each person may actually see or change.
grant usage on schema public to anon, authenticated;
grant select                         on public.items    to anon;
grant select, insert, update, delete on public.items    to authenticated;
grant select, update                 on public.profiles to authenticated;
grant select, insert, update, delete on public.claims   to authenticated;
grant select, insert                 on public.messages to authenticated;
grant select, insert, delete         on public.reports  to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.items    enable row level security;
alter table public.claims   enable row level security;
alter table public.messages enable row level security;
alter table public.reports  enable row level security;

-- Profiles
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin());

-- Items: anyone (even signed out) can browse; removed posts only for owner/admin.
drop policy if exists "items: read" on public.items;
create policy "items: read" on public.items
  for select to anon, authenticated
  using (status <> 'removed' or owner_id = auth.uid() or public.is_admin());
drop policy if exists "items: create own" on public.items;
create policy "items: create own" on public.items
  for insert to authenticated
  with check (owner_id = auth.uid() and status = 'open' and (at_office = false or public.is_admin()));
drop policy if exists "items: update own or admin" on public.items;
create policy "items: update own or admin" on public.items
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "items: delete own or admin" on public.items;
create policy "items: delete own or admin" on public.items
  for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- Claims
drop policy if exists "claims: read participants" on public.claims;
create policy "claims: read participants" on public.claims
  for select to authenticated
  using (claimant_id = auth.uid() or poster_id = auth.uid() or public.is_admin());
drop policy if exists "claims: create" on public.claims;
create policy "claims: create" on public.claims
  for insert to authenticated
  with check (
    claimant_id = auth.uid()
    and status = 'pending'
    and poster_id <> auth.uid()
    and poster_id = (select i.owner_id from public.items i where i.id = item_id and i.status = 'open')
  );
drop policy if exists "claims: poster decides" on public.claims;
create policy "claims: poster decides" on public.claims
  for update to authenticated using (poster_id = auth.uid() or public.is_admin());
drop policy if exists "claims: withdraw pending" on public.claims;
create policy "claims: withdraw pending" on public.claims
  for delete to authenticated
  using (public.is_admin() or (claimant_id = auth.uid() and status = 'pending'));

-- Messages: only the two people on an accepted claim.
drop policy if exists "messages: read participants" on public.messages;
create policy "messages: read participants" on public.messages
  for select to authenticated
  using (exists (select 1 from public.claims c
                 where c.id = claim_id and (c.claimant_id = auth.uid() or c.poster_id = auth.uid())));
drop policy if exists "messages: send" on public.messages;
create policy "messages: send" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (select 1 from public.claims c
                where c.id = claim_id and c.status = 'accepted'
                  and (c.claimant_id = auth.uid() or c.poster_id = auth.uid()))
  );

-- Reports
drop policy if exists "reports: create" on public.reports;
create policy "reports: create" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "reports: admin read" on public.reports;
create policy "reports: admin read" on public.reports
  for select to authenticated using (public.is_admin());
drop policy if exists "reports: admin delete" on public.reports;
create policy "reports: admin delete" on public.reports
  for delete to authenticated using (public.is_admin());

-- ---------- Realtime (live chat) ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ---------- Storage: item photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Photos live at item-photos/<uploader id>/<file>.jpg
drop policy if exists "item photos: upload own folder" on storage.objects;
create policy "item photos: upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "item photos: delete own" on storage.objects;
create policy "item photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- Moderation (same as supabase/moderation.sql)
-- =====================================================================
-- ---------- Profiles: bans ----------
alter table public.profiles add column if not exists banned boolean not null default false;
alter table public.profiles add column if not exists banned_at timestamptz;
alter table public.profiles add column if not exists ban_reason text;

-- Is the signed-in user banned?
create or replace function public.is_banned()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select banned from public.profiles where id = auth.uid()), false);
$$;

-- Is a given user banned? (used to hide a banned user's posts, even from signed-out visitors)
create or replace function public.is_user_banned(uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select banned from public.profiles where id = uid), false);
$$;
grant execute on function public.is_banned() to anon, authenticated;
grant execute on function public.is_user_banned(uuid) to anon, authenticated;

-- Only admins can change roles or bans; admins can't be banned.
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and auth.uid() is not null then
    raise exception 'Only admins can change roles';
  end if;
  if (new.banned, new.ban_reason, new.banned_at) is distinct from (old.banned, old.ban_reason, old.banned_at)
     and not public.is_admin() and auth.uid() is not null then
    raise exception 'Only admins can ban or unban accounts';
  end if;
  if new.banned and not old.banned then
    if old.role = 'admin' then raise exception 'Admins can''t be banned'; end if;
    new.banned_at := now();
  elsif not new.banned then
    new.banned_at := null;
    new.ban_reason := null;
  end if;
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;
  return new;
end;
$$;

-- ---------- Reports: details, review status, one report per person per post ----------
alter table public.reports add column if not exists details text not null default '';
alter table public.reports add column if not exists status text not null default 'open';
alter table public.reports add column if not exists action text;
alter table public.reports add column if not exists resolved_at timestamptz;
alter table public.reports add column if not exists resolved_by uuid references public.profiles (id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'reports_details_len') then
    alter table public.reports add constraint reports_details_len check (char_length(details) <= 500);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_status_check') then
    alter table public.reports add constraint reports_status_check check (status in ('open', 'dismissed', 'actioned'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_one_per_person') then
    -- keep only the earliest report if someone reported the same post twice before this rule existed
    delete from public.reports a using public.reports b
      where a.item_id = b.item_id and a.reporter_id = b.reporter_id and a.created_at > b.created_at;
    alter table public.reports add constraint reports_one_per_person unique (item_id, reporter_id);
  end if;
end $$;
create index if not exists reports_status on public.reports (status, created_at desc);

grant select, insert, update, delete on public.reports to authenticated;

-- ---------- Policies ----------
-- Posts by banned accounts are hidden from everyone except the owner and admins.
drop policy if exists "items: read" on public.items;
create policy "items: read" on public.items
  for select to anon, authenticated
  using ((status <> 'removed' and not public.is_user_banned(owner_id)) or owner_id = auth.uid() or public.is_admin());

-- Banned accounts can't post, claim, message or report.
drop policy if exists "items: create own" on public.items;
create policy "items: create own" on public.items
  for insert to authenticated
  with check (owner_id = auth.uid() and status = 'open' and not public.is_banned()
              and (at_office = false or public.is_admin()));

drop policy if exists "claims: create" on public.claims;
create policy "claims: create" on public.claims
  for insert to authenticated
  with check (
    claimant_id = auth.uid()
    and status = 'pending'
    and not public.is_banned()
    and poster_id <> auth.uid()
    and poster_id = (select i.owner_id from public.items i where i.id = item_id and i.status = 'open')
  );

drop policy if exists "messages: send" on public.messages;
create policy "messages: send" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and not public.is_banned()
    and exists (select 1 from public.claims c
                where c.id = claim_id and c.status = 'accepted'
                  and (c.claimant_id = auth.uid() or c.poster_id = auth.uid()))
  );

drop policy if exists "reports: create" on public.reports;
create policy "reports: create" on public.reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and not public.is_banned()
    and (select i.owner_id from public.items i where i.id = item_id) <> auth.uid()
  );

drop policy if exists "reports: admin update" on public.reports;
create policy "reports: admin update" on public.reports
  for update to authenticated using (public.is_admin());
