/* VIRTUAL BET — SPA shell, API client and pages */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const ls = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }, del(k) { try { localStorage.removeItem(k) } catch (e) {} } };

const API = {
  mode: 'server', token: ls.get('vb_token'), admin: ls.get('vb_admin') || '',
  async detect() {
    try { const c = new AbortController(); setTimeout(() => c.abort(), 1500);
      const r = await fetch('/api/health', { signal: c.signal }); const j = await r.json(); this.mode = j.ok ? 'server' : 'local';
    } catch (e) { this.mode = 'local'; }
  },
  async req(method, path, body) {
    if (this.mode === 'local') { await new Promise(r => setTimeout(r, 60)); return LocalServer.request(method, path, body, this.token, this.admin); }
    const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (this.token || ''), 'X-Admin-Token': this.admin },
      body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ error: 'Resposta inválida do servidor.' }));
    if (!r.ok) { const e = new Error(j.error || 'Erro'); e.status = r.status; throw e; }
    return j;
  },
  get(p) { return this.req('GET', p) }, post(p, b) { return this.req('POST', p, b || {}) }, put(p, b) { return this.req('PUT', p, b) }
};

const GAMES = [
  { id: 'dice', name: 'Dice Challenge', icon: '🎲', grad: '#7c3aed,#2563eb', diff: 'Fácil', desc: 'Preveja a soma de 2 dados: maior, menor ou exatamente 7.' },
  { id: 'coin', name: 'Coin Flip Challenge', icon: '🪙', grad: '#d97706,#F5C451', diff: 'Fácil → Expert', desc: 'Acerte uma sequência de 1 a 5 lançamentos.' },
  { id: 'rps', name: 'Pedra Papel Tesoura', icon: '✊', grad: '#db2777,#7c3aed', diff: 'Fácil', desc: 'Duelo clássico contra a CPU.' },
  { id: 'mines', name: 'Mines Puzzle', icon: '💣', grad: '#dc2626,#7c2d12', diff: 'Médio → Expert', desc: 'Revele casas seguras usando as pistas numéricas.' },
  { id: 'memory', name: 'Memory Challenge', icon: '🧠', grad: '#059669,#0ea5e9', diff: 'Fácil → Expert', desc: 'Encontre todos os pares com o mínimo de jogadas.' },
  { id: 'number', name: 'Number Challenge', icon: '🔢', grad: '#2563eb,#06b6d4', diff: 'Fácil → Expert', desc: 'Descubra o número secreto com dicas de maior/menor.' },
  { id: 'reflex', name: 'Reflex Challenge', icon: '⚡', grad: '#eab308,#ef4444', diff: 'Médio → Expert', desc: 'Clique assim que a tela ficar verde. 5 rodadas.' },
  { id: 'cards', name: 'Card Strategy', icon: '🃏', grad: '#4f46e5,#a21caf', diff: 'Médio', desc: 'Maior ou menor? Faça a maior sequência possível.' }
];
const DIFFS = [['easy', 'Fácil'], ['medium', 'Médio'], ['hard', 'Difícil'], ['expert', 'Expert']];

let ME = null, shownPoints = 0, DASH = null;
const app = { me: () => ME && ME.player };

/* ---------- UI helpers ---------- */
function toast(msg, type = '') { const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 3500); }
function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="card">${html}<div style="margin-top:16px"><button class="btn" data-close>Fechar</button></div></div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.dataset.close !== undefined) m.remove(); }); document.body.append(m); return m; }
function confetti(n = 60) { if (document.body.classList.contains('reduce')) return; const c = ['#8B5CF6', '#F5C451', '#34d399', '#f472b6', '#60a5fa'];
  for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.className = 'confetti'; d.style.left = Math.random() * 100 + 'vw'; d.style.background = c[i % 5];
    d.style.animationDuration = 1.5 + Math.random() * 2 + 's'; d.style.animationDelay = Math.random() * .4 + 's'; document.body.append(d); setTimeout(() => d.remove(), 4200); } }
let actx;
function sound(f = 660, d = .08) { const p = app.me(); if (!p || !p.settings || !p.settings.sound) return;
  try { actx ||= new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'triangle';
    g.gain.value = (p.settings.volume || 50) / 400; o.connect(g); g.connect(actx.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + d); o.stop(actx.currentTime + d); } catch (e) {} }
function animateCount(el, from, to) { const t0 = performance.now(), dur = 900;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
function setMe(v) {
  const prev = ME ? ME.player.points : v.player.points; ME = v; const p = v.player;
  const el = $('#pts'); if (el) animateCount(el, shownPoints || prev, p.points); shownPoints = p.points;
  $('#lvl').textContent = 'Nv ' + v.level; $('#topav').textContent = p.avatar;
  const s = p.settings || {}; document.documentElement.dataset.theme = s.theme || 'purple'; document.documentElement.dataset.large = s.largeText ? '1' : '';
  document.body.classList.toggle('reduce', !!s.reduceMotion);
}
async function call(fn, okMsg) { try { const r = await fn(); if (r && r.me) setMe(r.me); if (okMsg) toast(okMsg, 'ok'); return r; }
  catch (e) { toast(e.message, 'err'); sound(180, .2); if (e.status === 401) logout(); return null; } }
function rewardModal(r, title) {
  if (!r) return; if (r.win) { confetti(app.me().owned.includes('fx_confetti') ? 140 : 70); sound(880, .15); }
  const ach = (r.achievements || []).map(a => `<div class="gold">🏆 ${esc(a)}</div>`).join('');
  return `<div class="result"><div class="big">${r.win ? '🏆' : '🎮'}</div><h2 style="justify-content:center;margin:8px 0">${esc(title || (r.win ? 'Vitória!' : 'Fim de jogo'))}</h2>
    <div class="row" style="justify-content:center;gap:18px;font-size:20px;font-weight:800"><span class="gold">+${fmt(r.points)} pts</span><span style="color:var(--purple2)">+${fmt(r.xp)} XP</span></div>
    <div class="small muted" style="margin-top:6px">${r.combo > 1 ? `🔥 Combo x${r.combo} ` : ''}${r.pointsMult > 1 ? `· Pontos ${r.pointsMult}x ` : ''}${r.xpMult > 1 ? `· XP ${r.xpMult}x` : ''}</div>
    ${r.levelUp ? `<div class="gold" style="margin-top:8px;font-weight:800">⬆️ Subiu de nível! Agora nível ${ME.level}</div>` : ''}${ach}</div>`;
}
function xpBar(v) { const pct = Math.max(2, Math.min(100, (v.player.xp - v.levelFloor) / (v.nextLevel - v.levelFloor) * 100)); return `<div class="bar"><i style="width:${pct}%"></i></div>
  <div class="row between small muted" style="margin-top:6px"><span>${fmt(v.player.xp)} XP</span><span>Nível ${v.level + 1} em ${fmt(v.nextLevel)} XP</span></div>`; }
function timeLeft(t) { const ms = new Date(t) - Date.now(); if (ms <= 0) return 'agora'; const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
  return h ? `${h}h ${m}min` : m ? `${m}min ${s}s` : `${s}s`; }
function boosterList(p) { if (!p.boosters || !p.boosters.length) return '<div class="muted small">Nenhum booster ativo. Compre na loja ou resgate um código.</div>';
  return p.boosters.map(b => `<div class="row between"><span>${b.kind === 'xp' ? '⚡ XP' : '💠 Pontos'} <b class="gold">${b.multiplier}x</b> <span class="small muted">${esc(b.source)}</span></span><span class="small" data-countdown="${b.expiresAt}">${timeLeft(b.expiresAt)}</span></div>`).join(''); }
setInterval(() => document.querySelectorAll('[data-countdown]').forEach(e => e.textContent = timeLeft(e.dataset.countdown)), 1000);
const dt = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const dd = t => new Date(t).toLocaleDateString('pt-BR');

/* ---------- Router ---------- */
const PAGES = {
  dashboard: ['Painel', '🏠'], games: ['Jogos', '🎮'], shop: ['Loja', '🛍️'], missions: ['Missões', '🎯'], profile: ['Perfil', '👤'],
  leaderboard: ['Ranking', '🏆'], codes: ['Códigos', '🎟️'], settings: ['Configurações', '⚙️'], admin: ['Admin', '🛡️']
};
function nav() { $('#nav').innerHTML = Object.entries(PAGES).map(([k, [n, i]]) => `<a href="#${k}" data-p="${k}"><span class="ic">${i}</span>${n}</a>`).join(''); }
async function route() {
  if (!API.token) return renderAuth();
  const [page, arg] = (location.hash.slice(1) || 'dashboard').split('/');
  const fn = Pages[page] || Pages.dashboard;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.p === page));
  $('#side').classList.remove('open');
  $('#title').textContent = page === 'play' ? 'Jogar' : (PAGES[page] || PAGES.dashboard)[0];
  const v = $('#view'); v.className = 'page'; void v.offsetWidth; v.classList.add('page');
  v.innerHTML = '<div class="muted">Carregando…</div>';
  try { await fn(v, arg); } catch (e) { v.innerHTML = `<div class="card bad">${esc(e.message)}</div>`; if (e.status === 401) logout(); }
}
function logout() { API.token = null; ls.del('vb_token'); ME = null; route(); }

function renderAuth() {
  $('#shell').style.display = 'none'; const a = $('#auth'); a.style.display = 'block';
  a.innerHTML = `<div class="auth card"><div class="logo" style="justify-content:center;font-size:30px">🎰 <b>VIRTUAL BET</b></div>
  <p class="muted" style="margin-bottom:18px">Plataforma arcade com pontos <b>fictícios</b>. Sem dinheiro real, sem apostas — só habilidade e diversão.</p>
  <form id="regf" class="grid"><input class="input" id="regname" placeholder="Escolha seu nome de jogador" maxlength="16" required minlength="3">
  <button class="btn gold">Começar com 1.000 pontos</button></form>
  <p class="small muted" style="margin-top:14px">${API.mode === 'local' ? '⚠️ Modo demonstração: backend Go não detectado, dados salvos neste navegador.' : '✅ Conectado ao servidor.'}</p></div>`;
  $('#regf').onsubmit = async e => { e.preventDefault(); try { const r = await API.post('/api/register', { name: $('#regname').value }); API.token = r.token; ls.set('vb_token', r.token);
    a.style.display = 'none'; $('#shell').style.display = ''; setMe(r.me); location.hash = '#dashboard'; route(); confetti(); } catch (err) { toast(err.message, 'err'); } };
}

/* ---------- Pages ---------- */
const Pages = {};
Pages.dashboard = async v => {
  const d = DASH = await API.get('/api/dashboard'); setMe(d.me); const p = d.me.player;
  const chestReady = new Date(d.chest.readyAt) <= Date.now();
  const md = new Date(); const isBday = p.birthday && p.birthday === String(md.getMonth() + 1).padStart(2, '0') + '-' + String(md.getDate()).padStart(2, '0');
  const achs = Object.entries(p.achievements || {}).sort((a, b) => new Date(b[1]) - new Date(a[1])).slice(0, 4);
  v.innerHTML = `
  <div class="card hero"><div class="avatar ${esc(p.frame)}">${esc(p.avatar)}</div>
    <div><div class="muted small">Bem-vindo de volta,</div><h2 style="font-size:26px;margin:0">${esc(p.name)} ${p.effect === 'cos_crown' ? '👑' : ''}</h2>
      <div class="small" style="color:var(--purple2);margin-bottom:8px">${esc(p.title)} · Nível ${d.me.level}</div>${xpBar(d.me)}</div>
    <div style="text-align:right"><div class="muted small">Saldo de pontos fictícios</div><div style="font-size:34px;font-weight:900" class="gold">🪙 <span id="dashpts">${fmt(p.points)}</span></div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><a class="btn sm" href="#games">Jogar agora</a><a class="btn sm ghost" href="#shop">Loja</a></div></div></div>
  ${isBday ? `<div class="card" style="margin-top:18px;border-color:var(--gold)"><div class="row between"><b>🎂 Feliz aniversário! Presente de ${fmt(d.birthdayPoints)} pontos disponível.</b><button class="btn gold sm" id="bday">Resgatar</button></div></div>` : ''}
  <div class="grid g2" style="margin-top:18px">
    <div class="card"><h2>📅 Login diário <span class="small muted">sequência: ${d.daily.streak} dias</span></h2>
      <div class="streak">${d.daily.rewards.map((r, i) => `<div class="${i < (d.daily.claimedToday ? d.daily.day + 1 : d.daily.day) ? 'done' : ''} ${!d.daily.claimedToday && i === d.daily.day ? 'next' : ''}">Dia ${i + 1}<br><b class="gold">${r}</b></div>`).join('')}</div>
      <button class="btn gold" style="margin-top:12px;width:100%" id="daily" ${d.daily.claimedToday ? 'disabled' : ''}>${d.daily.claimedToday ? 'Volte amanhã ✓' : 'Resgatar recompensa do dia'}</button></div>
    <div class="card" style="text-align:center"><h2>🎁 Baú gratuito</h2><div class="chest" id="chestic">🧰</div>
      <div class="small muted">Conteúdo fixo: <b class="gold">${d.chest.points} pts</b> + <b>${d.chest.xp} XP</b> a cada ${d.chest.hours}h</div>
      <button class="btn" style="margin-top:10px" id="chest" ${chestReady ? '' : 'disabled'}>${chestReady ? 'Abrir baú' : 'Disponível em <span data-countdown="' + d.chest.readyAt + '"></span>'}</button></div>
    <div class="card"><h2>🚀 Boosters ativos</h2><div class="grid" style="gap:8px">${boosterList(p)}</div></div>
  </div>
  <h2 style="margin:26px 0 12px">🔥 Jogos em destaque</h2>
  <div class="grid g4">${GAMES.slice(0, 4).map(gameCard).join('')}</div>
  <div class="grid g2" style="margin-top:18px">
    <div class="card"><h2>🎯 Missões diárias</h2><div class="list">${d.missions.filter(m => m.type === 'daily').map(missionRow).join('')}</div><a href="#missions" class="small" style="color:var(--purple2)">Ver todas →</a></div>
    <div class="card"><h2>🏆 Conquistas recentes</h2><div class="list">${achs.length ? achs.map(([k, t]) => { const a = d.achievementDefs[k] || {}; return `<div><span style="font-size:26px">${a.Icon}</span><div><b>${esc(a.Name)}</b><div class="small muted">${esc(a.Desc)}</div></div><span class="tag r-${a.Rarity}" style="margin-left:auto">${a.Rarity}</span></div>`; }).join('') : '<div class="muted small">Vença um desafio para desbloquear sua primeira conquista!</div>'}</div></div>
    <div class="card"><h2>📢 Eventos</h2><div class="list">${d.events.map(e => `<div><span style="font-size:26px">${e.icon}</span><div><b>${esc(e.title)}</b><div class="small muted">${esc(e.desc)}</div><div class="small">${new Date(e.start) > Date.now() ? 'Começa ' + dd(e.start) : '<span class="ok">Ativo</span> até ' + dd(e.end)}</div></div></div>`).join('')}</div></div>
  </div>`;
  bindMissionClaims(v);
  bindGameCards(v);
  $('#daily').onclick = async () => { const r = await call(() => API.post('/api/daily/claim')); if (r) { confetti(); sound(990); modal(`<div class="big">📅</div><h2 style="justify-content:center">+${fmt(r.result)} pontos!</h2><p class="muted">Volte amanhã para manter sua sequência.</p>`); route(); } };
  $('#chest').onclick = async () => { $('#chestic').classList.add('open'); sound(520, .3); await new Promise(r => setTimeout(r, 900)); const r = await call(() => API.post('/api/chest/open'));
    if (r) { $('#chestic').textContent = '🎉'; confetti(); modal(`<div class="chest open">💎</div><h2 style="justify-content:center">Baú aberto!</h2><p class="gold" style="font-size:20px;font-weight:800">+${d.chest.points} pts · +${d.chest.xp} XP</p>`); setTimeout(route, 400); } };
  const b = $('#bday'); if (b) b.onclick = async () => { if (await call(() => API.post('/api/birthday/claim'), 'Feliz aniversário! 🎂')) { confetti(150); route(); } };
};
function gameCard(g) { const st = (app.me().stats || {})[g.id]; return `<button class="card tilt game-card" data-game="${g.id}"><div class="game-art" style="background:linear-gradient(135deg,${g.grad})"><span>${g.icon}</span></div>
  <h3>${g.name}</h3><div class="small muted">${g.desc}</div><div class="row between small"><span class="tag">${g.diff}</span><span class="muted">${st ? `${st.wins}/${st.plays} vitórias` : 'Novo'}</span></div></button>`; }
function bindGameCards(v) { v.querySelectorAll('[data-game]').forEach(b => b.onclick = () => location.hash = '#play/' + b.dataset.game); }
function missionRow(m) { const pct = Math.round(m.progress / m.goal * 100);
  return `<div><div style="flex:1"><div class="row between"><b>${esc(m.title)}</b><span class="small gold">+${m.points} pts${m.xp ? ' · +' + m.xp + ' XP' : ''}</span></div>
  <div class="bar" style="margin:6px 0"><i style="width:${pct}%"></i></div><div class="small muted">${m.progress}/${m.goal}</div></div>
  <button class="btn sm ${m.complete && !m.claimed ? 'gold' : 'ghost'}" data-claim="${m.id}" ${m.complete && !m.claimed ? '' : 'disabled'}>${m.claimed ? '✓ Resgatado' : m.complete ? 'Resgatar' : 'Em progresso'}</button></div>`; }
function bindMissionClaims(v) { v.querySelectorAll('[data-claim]').forEach(b => b.onclick = async () => { const r = await call(() => API.post('/api/missions/claim', { id: b.dataset.claim }));
  if (r) { confetti(); sound(880); toast(`Missão concluída! +${r.result.points} pts`, 'ok'); route(); } }); }

Pages.games = async v => { v.innerHTML = `<p class="muted" style="margin-bottom:16px">Nenhum jogo exige apostar pontos. Você só <b>ganha</b> pontos e XP de acordo com seu desempenho — quanto maior a dificuldade, maior a recompensa.</p>
  <div class="grid g4">${GAMES.map(gameCard).join('')}</div>`; bindGameCards(v); };
Pages.play = async (v, id) => { const g = GAMES.find(x => x.id === id); if (!g) return location.hash = '#games';
  v.innerHTML = `<div class="row" style="margin-bottom:14px"><a href="#games" class="btn ghost sm">← Jogos</a><h2 style="margin:0">${g.icon} ${g.name}</h2></div>
  <div class="grid" style="grid-template-columns:minmax(0,1fr)"><div class="card"><div id="stage" class="stage"></div></div>
  <div class="card"><h2>📖 Como jogar</h2><div class="small muted">${GameHelp[id]}</div></div></div>`;
  Games[id]($('#stage'));
};

Pages.shop = async v => {
  const d = await API.get('/api/shop'); setMe(d.me); const p = d.me.player; const cats = ['Todos', ...new Set(d.items.map(i => i.category))];
  let cat = 'Todos';
  const CAT_PT = { 'XP Boosters': 'Boosters', 'Cosmetic Items': 'Cosméticos', 'Profile Frames': 'Molduras', Avatars: 'Avatares', Titles: 'Títulos', 'Visual Effects': 'Efeitos', 'Special Bundles': 'Pacotes', Todos: 'Todos' };
  const draw = () => { const me = app.me();
    v.innerHTML = `<div class="notice" style="margin-bottom:14px">🔒 A loja usa apenas pontos fictícios ganhos jogando. Não há compras com dinheiro real. Boosters do mesmo tipo não acumulam.</div>
    <div class="tabs">${cats.map(c => `<button class="${c === cat ? 'on' : ''}" data-cat="${c}">${CAT_PT[c] || c}</button>`).join('')}</div>
    <div class="grid g3">${d.items.filter(i => cat === 'Todos' || i.category === cat).map(i => { const owned = me.owned.includes(i.id) && !(i.boostKind && !i.bundle);
      const active = i.boostKind && !i.bundle && me.boosters.some(b => b.kind === i.boostKind); const can = me.points >= i.price;
      const equipable = owned && ['Avatars', 'Titles', 'Profile Frames', 'Visual Effects', 'Cosmetic Items'].includes(i.category);
      return `<div class="card tilt"><div class="row between"><span style="font-size:42px">${i.icon}</span><span class="tag r-${i.rarity}">${i.rarity}</span></div>
      <h3 style="margin-top:8px">${esc(i.name)}</h3><div class="small muted" style="min-height:40px">${esc(i.desc)}</div>
      <div class="row between" style="margin-top:12px"><b class="gold">🪙 ${fmt(i.price)}</b>
      ${owned ? (equipable ? `<button class="btn sm ghost" data-equip="${i.id}">Equipar</button>` : '<span class="ok small">✓ Possui</span>')
        : active ? '<span class="small muted">Booster ativo</span>'
        : `<button class="btn sm" data-buy="${i.id}" ${can ? '' : 'disabled title="Pontos insuficientes"'}>${can ? 'Comprar' : 'Sem pontos'}</button>`}</div></div>`; }).join('')}</div>`;
    v.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; draw(); });
    v.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => { const it = d.items.find(x => x.id === b.dataset.buy);
      if (!confirm(`Comprar ${it.name} por ${fmt(it.price)} pontos fictícios?`)) return;
      const r = await call(() => API.post('/api/shop/buy', { id: it.id })); if (r) { confetti(40); sound(1046); modal(`<div class="big">${it.icon}</div><h2 style="justify-content:center">${esc(it.name)}</h2><p class="muted">Adicionado à sua conta!</p>`); draw(); } });
    v.querySelectorAll('[data-equip]').forEach(b => b.onclick = async () => { if (await call(() => API.post('/api/equip', { id: b.dataset.equip }), 'Item equipado!')) draw(); });
  }; draw();
};

Pages.missions = async v => {
  const d = await API.get('/api/missions'); setMe(d.me);
  const sec = (t, n) => `<div class="card"><h2>${n}</h2><div class="list">${d.missions.filter(m => m.type === t).map(missionRow).join('') || '<div class="muted small">Nenhuma missão.</div>'}</div></div>`;
  v.innerHTML = `<div class="grid g2">${sec('daily', '☀️ Diárias <span class="small muted">(reiniciam todo dia)</span>')}${sec('weekly', '📆 Semanais')}${sec('special', '✨ Especiais')}
  <div class="card"><h2>📜 Histórico</h2><div class="list">${(d.history || []).map(h => `<div><span class="ok">✓</span><div><div>${esc(h.text)}</div><div class="small muted">${dt(h.at)}</div></div></div>`).join('') || '<div class="muted small">Nenhuma missão resgatada ainda.</div>'}</div></div></div>`;
  bindMissionClaims(v);
};

Pages.profile = async (v, id) => {
  if (id && id !== app.me().id) return publicProfile(v, id);
  const me = await API.get('/api/me'); setMe(me); const p = me.player;
  const defs = (DASH && DASH.achievementDefs) || (await API.get('/api/dashboard')).achievementDefs;
  const shop = (await API.get('/api/shop')).items;
  const tot = Object.values(p.stats || {}).reduce((a, s) => ({ plays: a.plays + s.plays, wins: a.wins + s.wins }), { plays: 0, wins: 0 });
  v.innerHTML = `<div class="card hero"><div class="avatar ${esc(p.frame)}">${esc(p.avatar)}</div><div><h2 style="font-size:24px;margin:0">${esc(p.name)} ${p.effect === 'cos_crown' ? '👑' : ''}</h2>
    <div class="small" style="color:var(--purple2)">${esc(p.title)} · Nível ${me.level}</div><div style="margin-top:8px">${xpBar(me)}</div></div>
    <div class="row"><div class="pill gold">🪙 ${fmt(p.points)}</div><div class="pill">🎮 ${tot.plays} jogos</div><div class="pill">🏆 ${tot.wins} vitórias</div></div></div>
  <div class="grid g2" style="margin-top:18px">
   <div class="card"><h2>🏅 Conquistas (${Object.keys(p.achievements || {}).length}/${Object.keys(defs).length})</h2><div class="grid g4" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px">
    ${Object.entries(defs).map(([k, a]) => `<div style="text-align:center;padding:10px;border-radius:12px;background:rgba(255,255,255,.04);${p.achievements[k] ? '' : 'opacity:.35;filter:grayscale(1)'}" title="${esc(a.Desc)}"><div style="font-size:28px">${a.Icon}</div><div class="small">${esc(a.Name)}</div></div>`).join('')}</div></div>
   <div class="card"><h2>📊 Estatísticas</h2><table><tr><th>Jogo</th><th>Partidas</th><th>Vitórias</th><th class="hide-sm">Recorde</th><th>Pontos</th></tr>
    ${GAMES.map(g => { const s = (p.stats || {})[g.id] || { plays: 0, wins: 0, best: 0, earned: 0 }; return `<tr><td>${g.icon} ${g.name}</td><td>${s.plays}</td><td>${s.wins}</td><td class="hide-sm">${s.best}</td><td class="gold">${fmt(s.earned)}</td></tr>`; }).join('')}</table></div>
   <div class="card"><h2>🎒 Itens</h2><div class="row">${p.owned.length ? p.owned.map(id => { const i = shop.find(x => x.id === id); return i ? `<span class="pill" title="${esc(i.name)}">${i.icon} <span class="small">${esc(i.name)}</span></span>` : ''; }).join('') : '<span class="muted small">Nenhum item. Visite a loja!</span>'}</div></div>
   <div class="card"><h2>🕒 Atividade recente</h2><div class="list">${(p.activity || []).slice(0, 10).map(a => `<div><div style="flex:1">${esc(a.text)}</div><span class="small muted">${dt(a.at)}</span></div>`).join('')}</div></div>
   <div class="card"><h2>👥 Amigos</h2><form class="row" id="ff"><input class="input" id="fname" placeholder="Nome do jogador (ex.: NeonViper)" style="flex:1"><button class="btn">Adicionar</button></form>
    <div class="list" id="flist" style="margin-top:10px"></div></div>
  </div>`;
  const lb = await API.get('/api/leaderboard');
  $('#flist').innerHTML = lb.rows.filter(r => r.friend).map(r => `<div><span style="font-size:24px">${esc(r.avatar)}</span><a href="#profile/${r.id}" style="flex:1"><b>${esc(r.name)}</b> <span class="small muted">Nv ${r.level}</span></a><button class="btn sm ghost" data-rm="${esc(r.name)}">Remover</button></div>`).join('') || '<div class="muted small">Sem amigos ainda.</div>';
  $('#ff').onsubmit = async e => { e.preventDefault(); if (await call(() => API.post('/api/friends', { name: $('#fname').value }), 'Amigo adicionado!')) route(); };
  v.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (await call(() => API.post('/api/friends', { name: b.dataset.rm, op: 'remove' }), 'Amigo removido.')) route(); });
};
async function publicProfile(v, id) {
  const d = await API.get('/api/players/' + id); const q = d.player;
  v.innerHTML = `<a href="#leaderboard" class="btn ghost sm">← Ranking</a><div class="card hero" style="margin-top:14px"><div class="avatar ${esc(q.frame)}">${esc(q.avatar)}</div><div><h2 style="font-size:24px;margin:0">${esc(q.name)}</h2><div class="small" style="color:var(--purple2)">${esc(q.title)} · Nível ${q.level}</div></div><div class="pill gold">🪙 ${fmt(q.points)}</div></div>
  <div class="grid g2" style="margin-top:18px"><div class="card"><h2>🏅 Vitrine de conquistas</h2><div class="row">${Object.keys(q.achievements || {}).map(k => `<span class="pill">${d.achievementDefs[k].Icon} ${esc(d.achievementDefs[k].Name)}</span>`).join('') || '<span class="muted">Nenhuma.</span>'}</div></div>
  <div class="card"><h2>⚖️ Comparação de desempenho</h2><table><tr><th>Jogo</th><th>Você (vitórias)</th><th>${esc(q.name)}</th></tr>
  <tr><td><b>Nível</b></td><td>${d.mine.level}</td><td>${q.level}</td></tr><tr><td><b>Pontos</b></td><td>${fmt(d.mine.points)}</td><td>${fmt(q.points)}</td></tr>
  ${GAMES.map(g => `<tr><td>${g.icon} ${g.name}</td><td>${((d.mine.stats || {})[g.id] || {}).wins || 0}</td><td>${((q.stats || {})[g.id] || {}).wins || 0}</td></tr>`).join('')}</table></div></div>`;
}

Pages.leaderboard = async v => {
  const d = await API.get('/api/leaderboard'); let mode = 'global', friends = false;
  const draw = () => { let rows = [...d.rows]; if (mode === 'weekly') rows.sort((a, b) => b.weekly - a.weekly); if (friends) rows = rows.filter(r => r.friend || r.id === d.me);
    const medal = i => ['🥇', '🥈', '🥉'][i] || i + 1;
    v.innerHTML = `<div class="tabs"><button data-m="global" class="${mode === 'global' ? 'on' : ''}">🌍 Global</button><button data-m="weekly" class="${mode === 'weekly' ? 'on' : ''}">📆 Semanal</button><button data-f class="${friends ? 'on' : ''}">👥 Só amigos</button></div>
    <div class="card"><table><tr><th>#</th><th>Jogador</th><th>Nível</th><th>${mode === 'weekly' ? 'Pontos na semana' : 'Pontos'}</th><th class="hide-sm">Destaque</th></tr>
    ${rows.map((r, i) => `<tr class="${r.id === d.me ? 'me' : ''}"><td><b>${medal(i)}</b></td><td><a href="#profile/${r.id}">${esc(r.avatar)} <b>${esc(r.name)}</b></a><div class="small muted">${esc(r.title || '')}</div></td><td>${r.level}</td><td class="gold"><b>${fmt(mode === 'weekly' ? r.weekly : r.points)}</b></td><td class="hide-sm small">${esc(r.highlight)} <span class="muted">(${r.achievements})</span></td></tr>`).join('')}</table></div>`;
    v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); }); $('[data-f]', v).onclick = () => { friends = !friends; draw(); };
  }; draw();
};

Pages.codes = async v => {
  const me = await API.get('/api/me'); setMe(me); const p = me.player;
  v.innerHTML = `<div class="grid g2"><div class="card"><h2>🎟️ Resgatar código</h2><form id="cf" class="row"><input class="input" id="code" placeholder="Ex.: BEMVINDO" style="flex:1;text-transform:uppercase" required><button class="btn gold">Resgatar</button></form>
    <p class="small muted" style="margin-top:10px">Cada código pode ser resgatado uma vez por jogador e é validado pelo servidor. Experimente: <b>BEMVINDO</b>, <b>DEVGENIUS</b>, <b>XPBOOST</b> (ou <b>EXPIRADO</b> para ver a validação).</p><div id="cres"></div></div>
    <div class="card"><h2>📜 Histórico de resgates</h2><div class="list">${Object.entries(p.redeemed || {}).sort((a, b) => new Date(b[1]) - new Date(a[1])).map(([c, t]) => `<div><span class="ok">✓</span><b style="flex:1">${esc(c)}</b><span class="small muted">${dt(t)}</span></div>`).join('') || '<div class="muted small">Nenhum código resgatado.</div>'}</div></div></div>`;
  $('#cf').onsubmit = async e => { e.preventDefault(); const r = await call(() => API.post('/api/redeem', { code: $('#code').value }));
    if (r) { const c = r.result; confetti(); sound(990);
      modal(`<div class="chest open">🎁</div><h2 style="justify-content:center">Código ${esc(c.code)} resgatado!</h2>${c.points ? `<p class="gold" style="font-size:22px;font-weight:800">+${fmt(c.points)} pontos</p>` : ''}${c.boostKind ? `<p>⚡ Booster ${c.boostKind === 'xp' ? 'XP' : 'Pontos'} ${c.boostMult}x por ${c.boostMins} min</p>` : ''}<p class="small muted">Válido até ${dd(c.expiresAt)}</p>`); route(); } };
};

Pages.settings = async v => {
  const me = await API.get('/api/me'); const p = me.player, s = { ...p.settings };
  const sw = (k, label) => `<label class="switch"><span>${label}</span><input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''}></label>`;
  v.innerHTML = `<div class="grid g2"><div class="card"><h2>🔊 Som</h2>${sw('sound', 'Efeitos sonoros')}<label class="switch"><span>Volume</span><input type="range" min="0" max="100" value="${s.volume}" data-s="volume"></label><button class="btn ghost sm" style="margin-top:10px" id="test">Testar som</button></div>
   <div class="card"><h2>🎨 Tema</h2><div class="tabs">${[['purple', 'Neon Roxo'], ['gold', 'Ouro'], ['contrast', 'Alto contraste']].map(([k, n]) => `<button data-theme="${k}" class="${s.theme === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
   <div class="card"><h2>♿ Acessibilidade</h2>${sw('reduceMotion', 'Reduzir animações')}${sw('largeText', 'Texto maior')}</div>
   <div class="card"><h2>👤 Perfil</h2><form id="pf" class="grid" style="gap:10px"><label class="small muted">Nome de jogador<input class="input" id="pname" value="${esc(p.name)}" maxlength="16"></label>
    <label class="small muted">Aniversário (para o presente anual)<input class="input" type="date" id="pbday" value="${p.birthday ? '2000-' + p.birthday : ''}"></label><button class="btn">Salvar perfil</button></form></div>
   <div class="card"><h2>🚪 Sessão</h2><p class="small muted">Modo: ${API.mode === 'local' ? 'demonstração local (sem backend)' : 'servidor Go'}.</p><button class="btn ghost" id="out" style="margin-top:10px">Sair</button></div></div>`;
  const save = async () => { const r = await call(() => API.put('/api/settings', { settings: s })); if (r) setMe(r); };
  v.querySelectorAll('input[data-s]').forEach(i => i.onchange = () => { s[i.dataset.s] = i.type === 'checkbox' ? i.checked : +i.value; save(); });
  v.querySelectorAll('[data-theme]').forEach(b => b.onclick = async () => { s.theme = b.dataset.theme; await save(); v.querySelectorAll('[data-theme]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#test').onclick = () => { sound(660); setTimeout(() => sound(880), 120); };
  $('#pf').onsubmit = async e => { e.preventDefault(); const b = $('#pbday').value; const r = await call(() => API.put('/api/settings', { name: $('#pname').value, birthday: b ? b.slice(5) : '' }), 'Perfil salvo!'); if (r) setMe(r); };
  $('#out').onclick = () => { if (confirm('Sair desta conta? (Em modo demo, guarde o acesso: os dados ficam neste navegador.)')) logout(); };
};

Pages.admin = async v => {
  if (!API.admin) return adminLogin(v);
  let d; try { d = await API.get('/api/admin/overview'); } catch (e) { toast(e.message, 'err'); API.admin = ''; ls.del('vb_admin'); return adminLogin(v); }
  const a = d.analytics;
  v.innerHTML = `<div class="grid g4"><div class="card"><div class="muted small">Jogadores</div><b style="font-size:28px">${a.players}</b></div><div class="card"><div class="muted small">Partidas jogadas</div><b style="font-size:28px">${a.totalPlays}</b></div>
   <div class="card"><div class="muted small">Pontos em circulação</div><b style="font-size:28px" class="gold">${fmt(a.pointsInCirculation)}</b></div><div class="card"><div class="muted small">Códigos</div><b style="font-size:28px">${d.codes.length}</b></div></div>
  <div class="grid g2" style="margin-top:18px">
   <div class="card"><h2>👥 Jogadores</h2><table><tr><th>Nome</th><th>Nv</th><th>Pontos</th><th></th></tr>${d.players.map(p => `<tr><td>${esc(p.name)} ${p.banned ? '<span class="bad small">(suspenso)</span>' : ''}</td><td>${p.level}</td><td>${fmt(p.points)}</td>
    <td class="row"><button class="btn sm ghost" data-pp="${p.id}" data-d="100">+100</button><button class="btn sm ghost" data-ban="${p.id}" data-b="${!p.banned}">${p.banned ? 'Reativar' : 'Suspender'}</button></td></tr>`).join('')}</table></div>
   <div class="card"><h2>🎟️ Códigos promocionais</h2><table><tr><th>Código</th><th>Recompensa</th><th>Usos</th><th>Expira</th><th></th></tr>${d.codes.map(c => `<tr><td><b>${esc(c.code)}</b></td><td>${c.points} pts${c.boostKind ? ` + ${c.boostKind} ${c.boostMult}x` : ''}</td><td>${c.uses}${c.maxUses ? '/' + c.maxUses : ''}</td><td class="small">${dd(c.expiresAt)}</td>
    <td><button class="btn sm ghost" data-tc="${esc(c.code)}">${c.active ? 'Desativar' : 'Ativar'}</button></td></tr>`).join('')}</table>
    <form id="ncf" class="grid" style="gap:8px;margin-top:12px;grid-template-columns:repeat(auto-fit,minmax(110px,1fr))"><input class="input" name="code" placeholder="CÓDIGO" required><input class="input" name="points" type="number" min="0" placeholder="Pontos" required>
    <input class="input" name="maxUses" type="number" min="0" placeholder="Limite (0=∞)"><input class="input" name="expires" type="date" required><button class="btn">Criar/editar</button></form></div>
   <div class="card"><h2>🛍️ Itens da loja</h2><table><tr><th>Item</th><th>Preço</th><th></th></tr>${d.shop.map(i => `<tr><td>${i.icon} ${esc(i.name)}</td><td><input class="input" style="width:100px;padding:6px" type="number" min="0" value="${i.price}" data-price="${i.id}"></td>
    <td><button class="btn sm ghost" data-ti="${i.id}">${i.active ? 'Ocultar' : 'Exibir'}</button></td></tr>`).join('')}</table></div>
   <div class="card"><h2>🎯 Missões</h2><table><tr><th>Missão</th><th>Meta</th><th>Pontos</th><th></th></tr>${d.missions.map(m => `<tr><td>${esc(m.title)} <span class="small muted">${m.type}</span></td><td>${m.goal}</td><td><input class="input" style="width:90px;padding:6px" type="number" min="0" value="${m.points}" data-mp="${m.id}"></td>
    <td><button class="btn sm ghost" data-tm="${m.id}">${m.active ? 'Desativar' : 'Ativar'}</button></td></tr>`).join('')}</table></div>
   <div class="card"><h2>📢 Eventos</h2><div class="list">${d.events.map(e => `<div>${e.icon} <b style="flex:1">${esc(e.title)}</b><span class="small muted">${dd(e.start)} – ${dd(e.end)}</span></div>`).join('')}</div>
    <form id="nef" class="grid" style="gap:8px;margin-top:10px"><input class="input" name="title" placeholder="Título" required><input class="input" name="desc" placeholder="Descrição"><div class="row"><input class="input" style="flex:1" type="date" name="start" required><input class="input" style="flex:1" type="date" name="end" required></div><button class="btn">Criar evento</button></form></div>
   <div class="card"><h2>⚙️ Recompensas & estatísticas</h2><form id="cfgf" class="grid" style="gap:8px"><label class="small muted">Escala de recompensa dos jogos (%)<input class="input" name="rewardScale" type="number" min="10" max="300" value="${d.config.rewardScale}"></label>
    <label class="small muted">Baú: pontos<input class="input" name="chestPoints" type="number" min="0" value="${d.config.chestPoints}"></label><label class="small muted">Login diário (7 valores, vírgula)<input class="input" name="login" value="${d.config.loginRewards.join(',')}"></label><button class="btn">Salvar</button></form>
    <h3 style="margin-top:14px">Partidas por jogo</h3>${GAMES.map(g => `<div class="row between small"><span>${g.icon} ${g.name}</span><b>${d.gamesPlayed[g.id] || 0}</b></div>`).join('')}
    <button class="btn ghost sm" id="alo" style="margin-top:12px">Sair do admin</button></div></div>`;
  const A = (p, b, msg) => call(() => API.post('/api/admin/' + p, b), msg).then(r => r && route());
  v.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => A('player', { id: b.dataset.pp, delta: +b.dataset.d }, 'Pontos ajustados.'));
  v.querySelectorAll('[data-ban]').forEach(b => b.onclick = () => A('player', { id: b.dataset.ban, banned: b.dataset.b === 'true' }, 'Status atualizado.'));
  v.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => { const c = d.codes.find(x => x.code === b.dataset.tc); A('code', { ...c, active: !c.active }, 'Código atualizado.'); });
  v.querySelectorAll('[data-price]').forEach(i => i.onchange = () => { const it = d.shop.find(x => x.id === i.dataset.price); A('shop', { ...it, price: +i.value }, 'Preço atualizado.'); });
  v.querySelectorAll('[data-ti]').forEach(b => b.onclick = () => { const it = d.shop.find(x => x.id === b.dataset.ti); A('shop', { ...it, active: !it.active }, 'Item atualizado.'); });
  v.querySelectorAll('[data-mp]').forEach(i => i.onchange = () => { const m = d.missions.find(x => x.id === i.dataset.mp); A('mission', { ...m, points: +i.value }, 'Missão atualizada.'); });
  v.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { const m = d.missions.find(x => x.id === b.dataset.tm); A('mission', { ...m, active: !m.active }, 'Missão atualizada.'); });
  $('#ncf').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); A('code', { code: f.get('code'), points: +f.get('points'), maxUses: +f.get('maxUses') || 0, active: true, expiresAt: new Date(f.get('expires') + 'T23:59:59').toISOString() }, 'Código salvo.'); };
  $('#nef').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); A('event', { title: f.get('title'), desc: f.get('desc'), start: new Date(f.get('start')).toISOString(), end: new Date(f.get('end') + 'T23:59:59').toISOString() }, 'Evento criado.'); };
  $('#cfgf').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); A('config', { ...d.config, rewardScale: +f.get('rewardScale'), chestPoints: +f.get('chestPoints'), loginRewards: f.get('login').split(',').map(Number) }, 'Configuração salva.'); };
  $('#alo').onclick = () => { API.admin = ''; ls.del('vb_admin'); route(); };
};
function adminLogin(v) {
  v.innerHTML = `<div class="card auth" style="margin:4vh auto"><h2 style="justify-content:center">🛡️ Área administrativa</h2><p class="small muted">Acesso protegido pelo servidor via token (variável <code>ADMIN_TOKEN</code>).${API.mode === 'local' ? ' Em modo demo, use <b>demo-admin</b>.' : ''}</p>
  <form id="alf" class="row" style="margin-top:12px"><input class="input" type="password" id="atok" placeholder="Token de administrador" style="flex:1" required><button class="btn">Entrar</button></form></div>`;
  $('#alf').onsubmit = e => { e.preventDefault(); API.admin = $('#atok').value; ls.set('vb_admin', API.admin); route(); };
}

/* ---------- particles ---------- */
function particles() { const c = $('#particles'), x = c.getContext('2d'); let W, H; const P = [];
  const rs = () => { W = c.width = innerWidth; H = c.height = innerHeight; }; rs(); addEventListener('resize', rs);
  for (let i = 0; i < 46; i++) P.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + .4, v: Math.random() * .3 + .05, g: Math.random() < .25 });
  (function f() { if (!document.body.classList.contains('reduce')) { x.clearRect(0, 0, W, H);
    P.forEach(p => { p.y -= p.v; if (p.y < 0) { p.y = H; p.x = Math.random() * W; } x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fillStyle = p.g ? 'rgba(245,196,81,.55)' : 'rgba(139,92,246,.55)'; x.fill(); }); }
    requestAnimationFrame(f); })(); }

/* ---------- boot ---------- */
(async function boot() {
  nav(); particles();
  $('#menu').onclick = () => $('#side').classList.toggle('open');
  await API.detect();
  $('#modeinfo').textContent = API.mode === 'local' ? 'Modo demo (sem backend)' : 'Servidor Go conectado';
  if (API.token) { try { setMe(await API.get('/api/me')); } catch (e) { API.token = null; ls.del('vb_token'); } }
  if (API.token) { $('#auth').style.display = 'none'; $('#shell').style.display = ''; }
  addEventListener('hashchange', route); route();
})();
