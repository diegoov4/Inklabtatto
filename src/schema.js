// Esquema de la base de datos (SQLite dentro de un Durable Object)
export const SCHEMA = `

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  phone         TEXT,
  pass_hash     TEXT NOT NULL,
  pass_salt     TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'client',   -- client | admin
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash    TEXT PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at    TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS requests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  service       TEXT NOT NULL,
  artist        TEXT,
  zone          TEXT,
  size          TEXT,
  idea          TEXT NOT NULL,
  availability  TEXT,
  images        TEXT NOT NULL DEFAULT '[]',        -- JSON con claves de R2
  status        TEXT NOT NULL DEFAULT 'nueva',     -- nueva | revision | presupuesto | confirmada | completada | cancelada
  studio_note   TEXT,                              -- mensaje del estudio visible para el cliente
  price         TEXT,
  appointment   TEXT,                              -- fecha/hora de la cita confirmada
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  studio_updated_at TEXT,                          -- última respuesta del estudio
  client_seen_at TEXT                              -- última vez que el cliente vio sus solicitudes
);
CREATE INDEX IF NOT EXISTS idx_requests_user ON requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);

CREATE TABLE IF NOT EXISTS favorites (
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image         TEXT NOT NULL,
  page          TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, image)
);
-- Cambios de texto hechos con el editor (/editar). page = ruta ("/piercing/") o "*" para todas las páginas
CREATE TABLE IF NOT EXISTS text_edits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  page          TEXT NOT NULL,
  original      TEXT NOT NULL,
  text          TEXT NOT NULL,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (page, original)
);
-- Fotos cambiadas con el editor: original = ruta de la foto original, url = foto nueva en R2 (/media/...)
CREATE TABLE IF NOT EXISTS image_edits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  page          TEXT NOT NULL,
  original      TEXT NOT NULL,
  url           TEXT NOT NULL,
  css           TEXT,                              -- solo fondos: valor de background-image
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (page, original)
);

-- Intentos fallidos de acceso (para bloquear tras varios fallos)
CREATE TABLE IF NOT EXISTS login_attempts (
  ip            TEXT NOT NULL,
  at            TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts(ip, at);
`;

// Migraciones para bases de datos ya creadas (se ignoran si la columna ya existe)
export const MIGRATIONS = [
  'ALTER TABLE requests ADD COLUMN studio_updated_at TEXT',
  'ALTER TABLE requests ADD COLUMN client_seen_at TEXT',
  'ALTER TABLE image_edits ADD COLUMN css TEXT',
];
