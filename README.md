# 🎰 VIRTUAL BET — Plataforma Arcade

Plataforma arcade em português com **pontos 100% fictícios**: sem valor monetário, sem compra com dinheiro, sem saque, e **nenhum jogo exige apostar pontos** — você só ganha pontos/XP conforme o desempenho.

- **Frontend:** HTML5 + CSS3 + JavaScript puro (SPA com rotas por hash) — `frontend/`
- **Backend:** Go (somente biblioteca padrão), REST/JSON — `backend/`
- **Banco:** armazenamento de desenvolvimento em JSON atrás da interface `database.Store` (ver “Pendências”)

## Como rodar

Requisitos: Go 1.22+.

```bash
cd backend
ADMIN_TOKEN=minha-senha-admin go run .
```

Abra http://localhost:8080 — o servidor Go também serve o frontend. Variáveis: veja `config/config.example.env`
(`ADDR`, `ADMIN_TOKEN`, `DATA_FILE`, `FRONTEND_DIR`). Sem `ADMIN_TOKEN`, as rotas admin ficam desativadas.

**Modo demonstração:** se o frontend não encontrar o backend (ex.: abrir `index.html` direto ou a versão de arquivo único),
ele usa `js/local-server.js`, que emula a mesma API no navegador com `localStorage`. É só para demo, **não é seguro** —
o servidor Go é a fonte da verdade. Token admin no modo demo: `demo-admin`.
Gerar arquivo único: `python3 tools/build_standalone.py virtual-bet.html`.

## Funcionalidades concluídas

- **Painel:** boas-vindas, nível, barra de XP, saldo com contador animado, jogos em destaque, missões diárias, conquistas recentes, eventos, boosters ativos com contagem regressiva, login diário (sequência de 7 dias), baú gratuito de conteúdo fixo (100 pts + 60 XP a cada 4h), presente de aniversário anual.
- **8 jogos jogáveis** com instruções, seletor de dificuldade (Fácil/Médio/Difícil/Expert), tela de resultado e “Jogar novamente”:
  Dice, Coin Flip, Pedra-Papel-Tesoura, Mines (lógica estilo campo minado), Memory, Number, Reflex, Card Strategy.
- **Validação no servidor:** dados/moedas/RPS/cartas/número/minas são sorteados e mantidos em sessão no servidor (o cliente nunca vê o número secreto nem as minas). Memory e Reflex são medidos no cliente, mas o servidor rejeita resultados impossíveis (tempo de reação < 100ms, menos jogadas que pares, etc.). Todas as recompensas são calculadas no servidor; o saldo do cliente nunca é confiado. Limite de 700ms entre jogadas.
- **Combos** de desempenho (+10% por vitória seguida, até +50%).
- **Loja:** boosters de XP (2x–5x) e de pontos (2x–10x) com duração visível e **sem empilhamento** (um ativo por tipo, validado no backend), cosméticos, molduras, avatares, títulos, efeitos visuais, pacote com conteúdo fixo; itens possuídos, equipar, bloqueio sem saldo.
- **Missões** diárias/semanais/especiais com progresso, status, resgate e histórico.
- **Perfil:** avatar/moldura, nível, XP, conquistas (11), estatísticas por jogo, itens, atividade recente, amigos.
- **Ranking** global e semanal, filtro de amigos, nível, pontos, destaque de conquista; **perfil público** com vitrine de conquistas e comparação de desempenho.
- **Códigos:** validação no servidor, expiração, limite de usos, 1 resgate por jogador, histórico. `BEMVINDO` (500), `DEVGENIUS` (750), `XPBOOST` (XP 2x/30min), `EXPIRADO` (teste).
- **Configurações:** som/volume, tema (Roxo/Ouro/Alto contraste), reduzir animações, texto maior, nome e aniversário.
- **Admin** (header `X-Admin-Token`, comparação em tempo constante): jogadores (ajustar pontos, suspender), códigos (criar/editar/expiração/limite/ativar), loja (preço/visibilidade), missões (recompensa/ativar), eventos (criar), configuração de recompensas (escala, baú, login diário), estatísticas por jogo e analytics básicos.
- Visual: glassmorphism, neon, gradientes, hover 3D, partículas, confete, animação de baú, transições de página; responsivo (desktop/tablet/celular).

## Simplificações e pendências (honesto)

- **PostgreSQL não está conectado.** O backend usa `database.JSONStore` (memória + snapshot em `data.json`). O schema pronto está em `backend/database/schema.sql`; basta implementar `database.Store` com Postgres.
- **Autenticação de jogador** é por token aleatório guardado no navegador (sem senha/e-mail). Perder o token = perder a conta.
- Sessões de jogo (Number/Cards/Mines) ficam em memória e se perdem ao reiniciar o servidor.
- Memory e Reflex dependem de medições do cliente com checagem de plausibilidade — não é antitrapaça completa.
- Ranking inclui 5 jogadores-bot fictícios para demonstração.
- Admin: não há criação de novos tipos de jogo nem gráficos de analytics; edição de itens da loja limitada a preço/visibilidade (novos itens via API).
- Sem testes automatizados em Go; testado manualmente (curl + Playwright) nos fluxos principais.

## API (resumo)

`POST /api/register` · `GET /api/me` · `GET /api/dashboard` · `POST /api/daily/claim` · `POST /api/chest/open` · `POST /api/birthday/claim` ·
`GET /api/shop` · `POST /api/shop/buy` · `POST /api/equip` · `GET /api/missions` · `POST /api/missions/claim` · `POST /api/redeem` ·
`POST /api/games/{game}` · `GET /api/leaderboard` · `GET /api/players/{id}` · `POST /api/friends` · `PUT /api/settings` ·
Admin: `GET /api/admin/overview`, `POST /api/admin/{player|code|shop|mission|event|config}`.
