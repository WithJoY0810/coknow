CREATE TABLE projects (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  state TEXT NOT NULL,
  revision INTEGER NOT NULL,
  PRIMARY KEY(owner,id)
);
