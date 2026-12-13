-- =====================================================================
-- Moderation: report details & review status, account bans.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again. (Also included at the end of schema.sql.)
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
-- (Edits made from the Supabase dashboard / SQL Editor, where no user is signed in, are always allowed.)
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


-- Owners can edit their post but not un-remove it or flip the office flag.
-- (Edits made from the Supabase dashboard / SQL Editor, where no user is signed in, are always allowed.)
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
