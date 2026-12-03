-- PERSONAL LIFE ULTRA - migração 002: plano de assinatura escolhido no cadastro.
-- O pagamento online ainda não está integrado: status 'aguardando_pagamento'
-- até existir um provedor de pagamento; código promocional válido => 'promocional'.
CREATE TABLE subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('pessoal','casal','familiar')),
  children INTEGER NOT NULL DEFAULT 0,
  price_cents INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento','ativa','promocional','cancelada')),
  promo_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
