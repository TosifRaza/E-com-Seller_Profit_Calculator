CREATE TABLE cash_book (
  owner_id TEXT NOT NULL PRIMARY KEY,
  revision INTEGER NOT NULL CHECK(revision>0),
  entries TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
