create table if not exists daybook_books (
  book_id text primary key,
  dashboard text not null default 'kwd',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists daybook_books_updated_at_idx
  on daybook_books (updated_at desc);
