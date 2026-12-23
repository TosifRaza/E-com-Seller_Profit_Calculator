CREATE TABLE product_library (
  owner_id TEXT NOT NULL PRIMARY KEY,
  revision INTEGER NOT NULL CHECK(revision>0),
  products TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
