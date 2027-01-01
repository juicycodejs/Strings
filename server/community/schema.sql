-- The community's tables. Safe to run again: it only adds what's missing.
-- They live in a schema of their own, which hosts such as Supabase don't put on
-- the internet, with row security on and no exceptions. Only the server gets in.
create schema if not exists community;
revoke all on schema community from public;
set local search_path to community;

create table if not exists accounts (id text primary key, "emailKey" text not null unique, "emailBox" text not null, "madeAt" bigint not null, "seenAt" bigint not null, "agreedAt" bigint, "blockedAt" bigint);
create table if not exists sessions (id text primary key, kind text not null check (kind in ('person', 'admin')), owner text not null, "usedAt" bigint not null, until bigint not null);
create table if not exists codes (id text primary key, hash text not null, tries int not null, until bigint not null);
create table if not exists volunteers (
  id text primary key references accounts (id), name text not null, "whyBox" text not null, topics jsonb not null, state text not null check (state in ('applied', 'ready', 'paused', 'turned_down', 'removed')), "madeAt" bigint not null,
  "metAt" bigint, lessons jsonb not null, "agreedAt" bigint, "practisedAt" bigint, "feedbackBox" text,
  "onDuty" boolean not null, "seenAt" bigint not null, "breakUntil" bigint not null, "lastAt" bigint not null, asked boolean not null, mood text,
  -- Nobody can be ready without having done every step, whatever the code above says.
  check (state <> 'ready' or ("metAt" is not null and "agreedAt" is not null and "practisedAt" is not null))
);
create table if not exists admins (
  id text primary key, "emailKey" text not null unique, "emailBox" text not null, name text not null, owner boolean not null, "madeAt" bigint not null, "seenAt" bigint not null,
  password text, "secretBox" text, "lastStep" bigint not null, tries int not null, "lockedUntil" bigint not null
);
create table if not exists invites (id text primary key, admin text not null references admins (id) on delete cascade, "secretBox" text, until bigint not null);
create table if not exists chats (
  id text primary key, kind text not null check (kind in ('talk', 'practice')), state text not null check (state in ('waiting', 'offered', 'talking', 'ended')), "madeAt" bigint not null,
  account text, nick text not null, topics jsonb not null, "seenAt" bigint not null, volunteer text, admin text, missed jsonb not null,
  "offeredAt" bigint, "startedAt" bigint, "endedAt" bigint, "endedBy" text, "lastAt" bigint not null, heavy boolean not null, forget boolean not null
);
-- One conversation at a time, for both sides. Once an admin has taken over, the volunteer is free of it.
create unique index if not exists one_each on chats (account) where state <> 'ended' and account is not null;
create unique index if not exists one_per_volunteer on chats (volunteer) where state in ('offered', 'talking') and (admin is null or kind = 'practice');
create table if not exists messages (id text primary key, chat text not null references chats (id) on delete cascade, n int not null, "by" text not null check ("by" in ('person', 'volunteer', 'admin', 'note')), box text not null, at bigint not null, unique (chat, n));
create table if not exists alerts (id text primary key, chat text not null references chats (id) on delete cascade, kind text not null, at bigint not null, "doneAt" bigint);
create table if not exists reports (id text primary key, chat text references chats (id) on delete set null, against text not null check (against in ('volunteer', 'person')), volunteer text not null, account text not null, "whyBox" text, at bigint not null, "doneAt" bigint, verdict text);
create table if not exists looks (id text primary key, chat text not null references chats (id) on delete cascade, admin text not null, until bigint not null);
create table if not exists blocks (id text primary key, account text not null, volunteer text not null, at bigint not null);
create table if not exists desk (id text primary key check (id = 'desk'), "openUntil" bigint not null, "nextOpen" bigint, "tidiedAt" bigint not null, "sweptAt" bigint not null);
insert into desk values ('desk', 0, null, 0, 0) on conflict do nothing;
create table if not exists limits (id text primary key, n int not null, until bigint not null);

create table if not exists record (id text primary key, n int not null unique, at bigint not null, who text not null, what text not null, hash text not null);
create or replace function no_changes() returns trigger language plpgsql as $$ begin raise exception 'the record cannot be changed'; end $$;
drop trigger if exists no_changes on record;
create trigger no_changes before update or delete or truncate on record for each statement execute function no_changes();

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'community' loop
    execute format('alter table community.%I enable row level security', t);
    execute format('revoke all on community.%I from public', t);
  end loop;
end $$;
