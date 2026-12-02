-- PostgreSQL schema prepared for replacing the JSON development store (NOT wired yet; see README).
CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, token_hash TEXT NOT NULL, points INT NOT NULL DEFAULT 1000 CHECK (points >= 0),
  xp INT NOT NULL DEFAULT 0, weekly_points INT NOT NULL DEFAULT 0, avatar TEXT, title TEXT, frame TEXT, settings JSONB, birthday CHAR(5), banned BOOL DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE game_stats (player_id TEXT REFERENCES players(id), game TEXT, plays INT, wins INT, best INT, earned INT, PRIMARY KEY (player_id, game));
CREATE TABLE achievements (player_id TEXT REFERENCES players(id), achievement TEXT, unlocked_at TIMESTAMPTZ, PRIMARY KEY (player_id, achievement));
CREATE TABLE shop_items (id TEXT PRIMARY KEY, name TEXT, category TEXT, price INT CHECK (price >= 0), rarity TEXT, icon TEXT, description TEXT, active BOOL, boost_kind TEXT, boost_mult INT, boost_mins INT, bundle TEXT[]);
CREATE TABLE inventory (player_id TEXT REFERENCES players(id), item_id TEXT REFERENCES shop_items(id), PRIMARY KEY (player_id, item_id));
CREATE TABLE boosters (player_id TEXT REFERENCES players(id), kind TEXT, multiplier INT, expires_at TIMESTAMPTZ, source TEXT);
CREATE TABLE promo_codes (code TEXT PRIMARY KEY, points INT, boost_kind TEXT, boost_mult INT, boost_mins INT, item_id TEXT, expires_at TIMESTAMPTZ, max_uses INT, uses INT DEFAULT 0, active BOOL);
CREATE TABLE redemptions (player_id TEXT REFERENCES players(id), code TEXT REFERENCES promo_codes(code), redeemed_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (player_id, code));
CREATE TABLE missions (id TEXT PRIMARY KEY, type TEXT, title TEXT, metric TEXT, goal INT, points INT, xp INT, active BOOL);
CREATE TABLE mission_progress (player_id TEXT REFERENCES players(id), mission_id TEXT REFERENCES missions(id), period TEXT, progress INT, claimed BOOL, PRIMARY KEY (player_id, mission_id, period));
CREATE TABLE events (id TEXT PRIMARY KEY, title TEXT, description TEXT, icon TEXT, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ);
CREATE TABLE activity (player_id TEXT REFERENCES players(id), at TIMESTAMPTZ DEFAULT now(), text TEXT);
