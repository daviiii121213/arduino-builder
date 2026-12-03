-- PERSONAL LIFE ULTRA - migração 004: localização e uso de apps compartilhados
-- com os chefes da família. Só é gravado com o consentimento da própria pessoa
-- (configurações share_location / share_app_usage) e só os administradores leem.
CREATE TABLE member_locations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  accuracy REAL,
  at TEXT NOT NULL
);
CREATE INDEX idx_member_locations ON member_locations(family_id, user_id, at);

CREATE TABLE member_app_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  apps TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
