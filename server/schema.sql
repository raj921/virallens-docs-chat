create extension if not exists vector;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

create table if not exists documents (
  id uuid primary key,
  user_id uuid not null references users on delete cascade,
  name text not null,
  version int not null,
  pages int not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists chunks (
  id bigserial primary key,
  doc_id uuid not null references documents on delete cascade,
  user_id uuid not null references users on delete cascade,
  page int not null,
  head text not null,
  body text not null,
  embedding vector not null,
  tsv tsvector generated always as (to_tsvector('english', head || ' ' || body)) stored
);

create index if not exists chunks_user on chunks (user_id);
create index if not exists chunks_doc on chunks (doc_id);
create index if not exists chunks_tsv on chunks using gin (tsv);

alter table chunks alter column embedding type vector;

create table if not exists resets (
  token text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
