/* DEMO MODE ONLY.
 * When the Go backend is unreachable (e.g. the static preview), this file emulates the same
 * REST API in the browser using localStorage so the interface remains playable.
 * It mirrors backend/services/services.go. It is NOT secure — the real server is the source of truth. */
(function () {
  const KEY = 'vb_demo_state_v1';
  const now = () => Date.now();
  const day = (t = now()) => new Date(t).toISOString().slice(0, 10);
  const week = (t = now()) => { const d = new Date(t); d.setUTCHours(0,0,0,0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); return d.getUTCFullYear() + '-W' + String(Math.ceil(((d - y) / 864e5 + 1) / 7)).padStart(2, '0'); };
  const R = n => Math.floor(Math.random() * n);
  const DIFF = { easy: 1, medium: 1.5, hard: 2, expert: 3 };
  const GAMES = ['dice','coin','rps','mines','memory','number','reflex','cards'];
  const NAMES = { dice:'Dice Challenge', coin:'Coin Flip Challenge', rps:'Pedra Papel Tesoura', mines:'Mines Puzzle', memory:'Memory Challenge', number:'Number Challenge', reflex:'Reflex Challenge', cards:'Card Strategy' };
  const ACH = {
    first_win:{Name:'Primeira Vitória',Desc:'Vença qualquer desafio.',Icon:'🥇',Rarity:'Common'},
    wins10:{Name:'Dez Vitórias',Desc:'Acumule 10 vitórias.',Icon:'🔟',Rarity:'Rare'},
    wins50:{Name:'Veterano',Desc:'Acumule 50 vitórias.',Icon:'🎖️',Rarity:'Epic'},
    level5:{Name:'Nível 5',Desc:'Alcance o nível 5.',Icon:'⭐',Rarity:'Rare'},
    level10:{Name:'Nível 10',Desc:'Alcance o nível 10.',Icon:'🌟',Rarity:'Legendary'},
    collector:{Name:'Colecionador',Desc:'Possua 3 itens da loja.',Icon:'🛍️',Rarity:'Rare'},
    reflex250:{Name:'Reflexo Relâmpago',Desc:'Média abaixo de 250ms no Reflex.',Icon:'⚡',Rarity:'Epic'},
    memory_pro:{Name:'Memória Perfeita',Desc:'Memory sem erros.',Icon:'🧠',Rarity:'Epic'},
    combo5:{Name:'Combo x5',Desc:'Vença 5 desafios seguidos.',Icon:'🔥',Rarity:'Epic'},
    explorer:{Name:'Explorador',Desc:'Jogue os 8 jogos.',Icon:'🧭',Rarity:'Rare'},
    rich:{Name:'Magnata Fictício',Desc:'Tenha 10.000 pontos.',Icon:'💰',Rarity:'Legendary'}
  };
  const level = xp => Math.floor(Math.sqrt(xp / 100)) + 1;
  const floorXP = l => 100 * (l - 1) * (l - 1);
  class E extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  function seed() {
    const far = now() + 365 * 864e5;
    const it = (id, name, cat, price, rar, icon, desc, x = {}) => ({ id, name, category: cat, price, rarity: rar, icon, desc, active: true, ...x });
    const bo = (id, name, price, rar, kind, mult, mins) => it(id, name, 'XP Boosters', price, rar, kind === 'xp' ? '⚡' : '💠',
      kind === 'xp' ? `Multiplica o XP ganho por ${mult}x durante ${mins} min.` : `Multiplica pontos ganhos em desafios por ${mult}x durante ${mins} min.`, { boostKind: kind, boostMult: mult, boostMins: mins });
    const shop = [bo('xp2','XP Boost 2x',300,'Common','xp',2,15), bo('xp3','XP Boost 3x',600,'Rare','xp',3,15), bo('xp4','XP Boost 4x',1000,'Epic','xp',4,10), bo('xp5','XP Boost 5x',1600,'Legendary','xp',5,10),
      bo('pt2','Pontos 2x',400,'Common','points',2,15), bo('pt3','Pontos 3x',800,'Rare','points',3,10), bo('pt4','Pontos 4x',1300,'Epic','points',4,10), bo('pt5','Pontos 5x',1900,'Epic','points',5,5), bo('pt10','Pontos 10x',3500,'Legendary','points',10,5),
      it('cos_neon','Trilha Neon','Cosmetic Items',250,'Common','✨','Brilho neon no seu cartão de perfil.'), it('cos_crown','Coroa Dourada','Cosmetic Items',900,'Epic','👑','Uma coroa exibida ao lado do seu nome.'),
      it('frame_purple','Moldura Ametista','Profile Frames',350,'Rare','🟪','Moldura roxa com brilho.'), it('frame_gold','Moldura Dourada','Profile Frames',1200,'Legendary','🟨','Moldura de ouro animada.'),
      it('av_robot','Avatar Robô','Avatars',200,'Common','🤖','Avatar robótico.'), it('av_dragon','Avatar Dragão','Avatars',700,'Epic','🐉','Avatar dragão lendário.'), it('av_alien','Avatar Alien','Avatars',450,'Rare','👽','Avatar de outro mundo.'),
      it('t_legend','Título: Lenda do Arcade','Titles',800,'Epic','🏆','Exibe o título Lenda do Arcade.'), it('t_strat','Título: Estrategista','Titles',300,'Rare','🧠','Exibe o título Estrategista.'),
      it('fx_confetti','Efeito Confete','Visual Effects',400,'Rare','🎉','Confete extra ao ganhar recompensas.'), it('fx_stars','Efeito Estelar','Visual Effects',650,'Epic','🌟','Partículas estelares no painel.'),
      it('bundle_start','Pacote Iniciante','Special Bundles',900,'Epic','🎁','Avatar Robô + Moldura Ametista + XP Boost 2x (conteúdo fixo).', { bundle: ['av_robot','frame_purple'], boostKind: 'xp', boostMult: 2, boostMins: 15 })];
    const s = { players: {}, tokens: {}, shop, gamesPlayed: {},
      codes: { BEMVINDO: { code:'BEMVINDO', points:500, expiresAt:far, maxUses:0, uses:0, active:true }, DEVGENIUS: { code:'DEVGENIUS', points:750, expiresAt:far, maxUses:1000, uses:0, active:true },
        XPBOOST: { code:'XPBOOST', points:0, boostKind:'xp', boostMult:2, boostMins:30, expiresAt:far, maxUses:0, uses:0, active:true }, EXPIRADO: { code:'EXPIRADO', points:100, expiresAt: now() - 864e5, maxUses:0, uses:0, active:true } },
      missions: [
        { id:'d_play3', type:'daily', title:'Jogue 3 desafios', metric:'plays', goal:3, points:150, xp:50, active:true },
        { id:'d_win2', type:'daily', title:'Vença 2 desafios', metric:'wins', goal:2, points:200, xp:80, active:true },
        { id:'d_earn300', type:'daily', title:'Ganhe 300 pontos em jogos', metric:'earned', goal:300, points:150, xp:60, active:true },
        { id:'w_play20', type:'weekly', title:'Jogue 20 desafios', metric:'plays', goal:20, points:800, xp:300, active:true },
        { id:'w_distinct5', type:'weekly', title:'Experimente 5 jogos diferentes', metric:'distinct', goal:5, points:600, xp:250, active:true },
        { id:'s_level5', type:'special', title:'Alcance o nível 5', metric:'level', goal:5, points:1000, xp:0, active:true },
        { id:'s_redeem', type:'special', title:'Resgate um código promocional', metric:'redeem', goal:1, points:200, xp:100, active:true }],
      events: [
        { id:'ev1', title:'Semana do Reflexo', desc:'Recordes de reflexo valem conquistas especiais.', start: now()-2*864e5, end: now()+5*864e5, icon:'⚡' },
        { id:'ev2', title:'Torneio da Memória', desc:'Ranking semanal focado no Memory Challenge.', start: now()+3*864e5, end: now()+10*864e5, icon:'🧠' },
        { id:'ev3', title:'Festival Neon', desc:'Itens cosméticos neon em destaque na loja.', start: now()-10*864e5, end: now()+20*864e5, icon:'🌈' }],
      config: { loginRewards:[50,75,100,150,200,300,500], chestPoints:100, chestXp:60, chestHours:4, birthdayPoints:1000, rewardScale:100 } };
    [['NeonViper','🐍',8200,5200],['PixelQueen','👸',6900,4100],['ByteKnight','🛡️',5400,3300],['LunaArcade','🌙',4100,2500],['ZeroLag','🎯',2600,1500]].forEach(([n,a,p,xp],i) => {
      s.players['bot'+i] = { id:'bot'+i, name:n, avatar:a, title:'Veterano', points:p, xp, weeklyPoints: Math.floor(p/4), bot:true, achievements:{ first_win: now(), wins10: now() }, stats:{} }; });
    return s;
  }
  let S; try { S = JSON.parse(localStorage.getItem(KEY)) } catch (e) {}
  if (!S) S = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} };
  const sessions = {};

  function norm(p) {
    p.stats ||= {}; p.achievements ||= {}; p.missions ||= {}; p.redeemed ||= {}; p.boosters ||= []; p.owned ||= []; p.activity ||= []; p.friends ||= []; p.missionHistory ||= [];
    if (!p.bot && p.weekKey !== week()) { p.weekKey = week(); p.weeklyPoints = 0; }
    p.boosters = p.boosters.filter(b => b.expiresAt > now());
  }
  const log = (p, text) => { p.activity.unshift({ at: now(), text }); p.activity.length = Math.min(p.activity.length, 30); };
  const view = p => { const l = level(p.xp); return { player: p, level: l, levelFloor: floorXP(l), nextLevel: floorXP(l + 1) }; };
  const boost = (p, k) => (p.boosters.find(b => b.kind === k && b.expiresAt > now()) || { multiplier: 1 }).multiplier;
  function addBooster(p, kind, mult, mins, source) {
    if (boost(p, kind) > 1) throw new E(409, 'Você já tem um booster deste tipo ativo. Aguarde ele expirar.');
    p.boosters.push({ kind, multiplier: mult, expiresAt: now() + mins * 6e4, source });
  }
  function unlock(p, id) { if (!p.achievements[id]) { p.achievements[id] = now(); log(p, 'Conquista desbloqueada: ' + ACH[id].Name); } }
  function checkAch(p) {
    const wins = Object.values(p.stats).reduce((a, s) => a + s.wins, 0);
    if (wins >= 1) unlock(p, 'first_win'); if (wins >= 10) unlock(p, 'wins10'); if (wins >= 50) unlock(p, 'wins50');
    if (level(p.xp) >= 5) unlock(p, 'level5'); if (level(p.xp) >= 10) unlock(p, 'level10');
    if (p.owned.length >= 3) unlock(p, 'collector'); if (p.combo >= 5) unlock(p, 'combo5');
    if (Object.keys(p.stats).length >= 8) unlock(p, 'explorer'); if (p.points >= 10000) unlock(p, 'rich');
  }
  function grant(p, pts, xp, why) {
    p.points += pts; p.weeklyPoints += pts; const b = level(p.xp); p.xp += xp;
    if (level(p.xp) > b) log(p, `Subiu para o nível ${level(p.xp)}!`);
    if (why) log(p, why); checkAch(p);
  }
  const period = t => t === 'daily' ? day() : t === 'weekly' ? week() : 'special';
  function mp(p, m) { let pr = p.missions[m.id]; if (!pr || pr.period !== period(m.type)) { pr = p.missions[m.id] = { progress: 0, claimed: false, period: period(m.type) }; } return pr; }
  const track = (p, metric, n) => S.missions.forEach(m => { if (m.active && m.metric === metric) mp(p, m).progress += n; });
  const trackDistinct = (p, g) => S.missions.forEach(m => { if (m.active && m.metric === 'distinct') mp(p, m).progress |= 1 << GAMES.indexOf(g); });
  const pop = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };
  function missions(p) {
    return S.missions.filter(m => m.active).map(m => { const pr = mp(p, m); let v = m.metric === 'distinct' ? pop(pr.progress) : m.metric === 'level' ? level(p.xp) : pr.progress;
      v = Math.min(v, m.goal); return { ...m, progress: v, claimed: pr.claimed, complete: v >= m.goal }; });
  }
  function finish(p, game, win, basePts, baseXP, score) {
    const r = { win, pointsMult: boost(p, 'points'), xpMult: boost(p, 'xp') };
    p.combo = win ? (p.combo || 0) + 1 : 0; r.combo = p.combo;
    const cb = win ? 1 + Math.min(p.combo - 1, 5) * 0.1 : 1, sc = S.config.rewardScale / 100;
    r.points = Math.floor(basePts * cb * sc) * r.pointsMult; r.xp = Math.floor(baseXP * sc) * r.xpMult;
    const st = p.stats[game] ||= { plays: 0, wins: 0, best: 0, earned: 0 };
    st.plays++; if (win) st.wins++; if (score > st.best) st.best = score; st.earned += r.points;
    S.gamesPlayed[game] = (S.gamesPlayed[game] || 0) + 1;
    const before = Object.keys(p.achievements).length, lvl = level(p.xp);
    grant(p, r.points, r.xp, ''); r.levelUp = level(p.xp) > lvl;
    log(p, `${win ? 'Venceu' : 'Jogou'} ${NAMES[game]}: +${r.points} pts, +${r.xp} XP`);
    track(p, 'plays', 1); if (win) track(p, 'wins', 1); track(p, 'earned', r.points); trackDistinct(p, game);
    if (game === 'reflex' && win && score >= 750) unlock(p, 'reflex250');
    if (game === 'memory' && score >= 1000) unlock(p, 'memory_pro');
    checkAch(p);
    const keys = Object.entries(p.achievements).sort((a, b) => b[1] - a[1]).slice(0, Object.keys(p.achievements).length - before);
    r.achievements = keys.map(k => ACH[k[0]].Name);
    return r;
  }
  const maxTries = d => ({ easy: 8, medium: 8, hard: 10, expert: 11 })[d];
  function play(p, game, b) {
    const a = b.action || '', key = p.id + game, out = {};
    const instant = ['', 'play', 'submit'].includes(a);
    if (instant && now() - (p._last || 0) < 700) throw new E(429, 'Calma! Aguarde um instante entre as jogadas.');
    if (instant) p._last = now();
    const dd = () => { const d = b.difficulty || 'easy'; if (!DIFF[d]) throw new E(400, 'Dificuldade inválida.'); return d; };
    switch (game) {
      case 'dice': { const g = b.guess; if (!['high','low','seven'].includes(g)) throw new E(400, 'Escolha: maior, menor ou sete.');
        const x = R(6) + 1, y = R(6) + 1, s = x + y, win = (g === 'high' && s > 7) || (g === 'low' && s < 7) || (g === 'seven' && s === 7);
        out.dice = [x, y]; out.reward = finish(p, game, win, win ? (g === 'seven' ? 140 : 40) : 0, win ? (g === 'seven' ? 60 : 25) : 8, s); break; }
      case 'coin': { const c = b.calls || []; if (c.length < 1 || c.length > 5) throw new E(400, 'Faça de 1 a 5 previsões.');
        const res = c.map(() => ['cara','coroa'][R(2)]), hits = res.filter((r, i) => r === c[i]).length, win = hits === c.length;
        out.results = res; out.hits = hits; out.reward = finish(p, game, win, win ? 25 * 2 ** (c.length - 1) : 0, 6 + hits * 6, hits); break; }
      case 'rps': { const mv = ['pedra','papel','tesoura'], mi = mv.indexOf(b.move); if (mi < 0) throw new E(400, 'Jogada inválida.');
        const ci = R(3); let o = 'empate', pts = 10, xp = 8; if ((mi - ci + 3) % 3 === 1) { o = 'vitoria'; pts = 50; xp = 20; } else if (mi !== ci) { o = 'derrota'; pts = 0; xp = 5; }
        out.cpu = mv[ci]; out.outcome = o; out.reward = finish(p, game, o === 'vitoria', pts, xp, 0); break; }
      case 'number': {
        if (a === 'start') { const d = dd(), max = { easy: 50, medium: 100, hard: 500, expert: 1000 }[d]; sessions[key] = { d, secret: R(max) + 1, max, tries: 0 }; out.max = max; out.maxTries = maxTries(d); break; }
        const ss = sessions[key]; if (!ss) throw new E(400, 'Inicie uma partida primeiro.');
        const g = Math.floor(b.guess); if (!(g >= 1 && g <= ss.max)) throw new E(400, `Escolha um número entre 1 e ${ss.max}.`);
        ss.tries++; out.tries = ss.tries;
        if (g === ss.secret) { const left = maxTries(ss.d) - ss.tries; out.hint = 'acertou'; out.done = true; out.reward = finish(p, game, true, Math.floor((40 + left * 15) * DIFF[ss.d]), Math.floor(30 * DIFF[ss.d]), left + 1); delete sessions[key]; }
        else if (ss.tries >= maxTries(ss.d)) { out.hint = 'fim'; out.done = true; out.secret = ss.secret; out.reward = finish(p, game, false, 0, 10, 0); delete sessions[key]; }
        else out.hint = g < ss.secret ? 'maior' : 'menor';
        break; }
      case 'cards': {
        if (a === 'start') { sessions[key] = { d: dd(), card: R(13) + 1, streak: 0 }; out.card = sessions[key].card; break; }
        const ss = sessions[key]; if (!ss) throw new E(400, 'Inicie uma partida primeiro.');
        if (a === 'guess') { let n = R(13) + 1; while (n === ss.card) n = R(13) + 1;
          const ok = (b.guess === 'higher' && n > ss.card) || (b.guess === 'lower' && n < ss.card); out.card = n; out.correct = ok; ss.card = n;
          if (ok) { ss.streak++; out.streak = ss.streak; if (ss.streak < 10) break; } }
        out.streak = ss.streak; out.done = true; out.reward = finish(p, game, ss.streak >= 3, Math.floor(ss.streak * ss.streak * 6 * DIFF[ss.d]), 8 + ss.streak * 5, ss.streak); delete sessions[key]; break; }
      case 'mines': {
        if (a === 'start') { const d = dd(), size = { easy: 5, medium: 6, hard: 7, expert: 8 }[d], cnt = { easy: 3, medium: 6, hard: 10, expert: 15 }[d], mines = new Set();
          while (mines.size < cnt) mines.add(R(size * size)); sessions[key] = { d, size, mines, open: new Set() }; out.size = size; out.mines = cnt; break; }
        const ss = sessions[key]; if (!ss) throw new E(400, 'Inicie uma partida primeiro.');
        const total = ss.size * ss.size - ss.mines.size; let fin = a === 'stop', hit = false;
        if (a === 'reveal') { const c = b.cell; if (!(c >= 0 && c < ss.size * ss.size) || ss.open.has(c)) throw new E(400, 'Célula inválida.');
          if (ss.mines.has(c)) { hit = fin = true; } else { ss.open.add(c); out.cell = c; let n = 0; const r0 = Math.floor(c / ss.size), c0 = c % ss.size;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r1 = r0 + dr, c1 = c0 + dc; if ((dr || dc) && r1 >= 0 && c1 >= 0 && r1 < ss.size && c1 < ss.size && ss.mines.has(r1 * ss.size + c1)) n++; }
            out.adjacent = n; if (ss.open.size === total) fin = true; } }
        out.opened = ss.open.size;
        if (fin) { const cleared = ss.open.size === total; let pts = Math.floor(ss.open.size * 6 * DIFF[ss.d]); if (hit) pts = Math.floor(pts / 2); if (cleared) pts += Math.floor(150 * DIFF[ss.d]);
          Object.assign(out, { done: true, hit, minesAt: [...ss.mines], cleared }); out.reward = finish(p, game, cleared || (!hit && ss.open.size >= total / 2), pts, 10 + ss.open.size * 2, ss.open.size); delete sessions[key]; }
        break; }
      case 'memory': { const d = dd(), m = DIFF[d], pairs = { easy: 6, medium: 8, hard: 10, expert: 12 }[d];
        if (b.moves < pairs || b.seconds < pairs * 0.6 || b.moves > 500) throw new E(400, 'Resultado inválido rejeitado pelo servidor.');
        const eff = pairs / b.moves, score = Math.floor(eff * 1000); out.score = score; out.reward = finish(p, game, true, Math.floor((60 + eff * 140) * m), Math.floor(30 * m), score); break; }
      case 'reflex': { const d = dd(), m = DIFF[d], t = b.times || []; if (t.length !== 5) throw new E(400, 'São necessárias 5 medições.');
        if (t.some(x => x < 100 || x > 3000)) throw new E(400, 'Tempo de reação inválido rejeitado pelo servidor.');
        const avg = t.reduce((a, b) => a + b, 0) / 5, target = { easy: 450, medium: 380, hard: 320, expert: 270 }[d], win = avg <= target;
        out.avg = Math.floor(avg); out.target = target; out.reward = finish(p, game, win, win ? Math.floor((target - avg + 50) * m * 0.8) : 0, Math.floor(15 * m), Math.floor(Math.max(0, 1000 - avg))); break; }
      default: throw new E(404, 'Jogo não encontrado.');
    }
    return out;
  }
  const owns = (p, id) => p.owned.includes(id);
  function daily(p) { const t = day(), y = day(now() - 864e5); let st = p.streak || 0; if (p.loginClaimedDay !== t && p.loginClaimedDay !== y) st = 0;
    return { rewards: S.config.loginRewards, streak: st, day: p.loginClaimedDay === t ? (st - 1) % 7 : st % 7, claimedToday: p.loginClaimedDay === t }; }
  const events = () => S.events.filter(e => e.end > now()).sort((a, b) => a.start - b.start);

  const actions = {
    daily(p) { if (p.loginClaimedDay === day()) throw new E(409, 'Recompensa diária já resgatada hoje.');
      if (p.loginClaimedDay !== day(now() - 864e5)) p.streak = 0; const amt = S.config.loginRewards[(p.streak || 0) % 7]; p.streak = (p.streak || 0) + 1; p.loginClaimedDay = day();
      grant(p, amt, 20, `Login diário (dia ${(p.streak - 1) % 7 + 1}): +${amt} pts`); return amt; },
    chest(p) { if (now() < (p.chestReadyAt || 0)) throw new E(409, 'O baú ainda está recarregando.'); p.chestReadyAt = now() + S.config.chestHours * 36e5;
      grant(p, S.config.chestPoints, S.config.chestXp, `Baú gratuito aberto: +${S.config.chestPoints} pts, +${S.config.chestXp} XP`); },
    birthday(p) { const d = new Date(), md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!p.birthday) throw new E(400, 'Defina sua data de aniversário nas configurações.'); if (p.birthday !== md) throw new E(400, 'Hoje não é seu aniversário. 🎂');
      if (p.birthdayYear === d.getFullYear()) throw new E(409, 'Presente de aniversário já resgatado este ano.'); p.birthdayYear = d.getFullYear(); grant(p, S.config.birthdayPoints, 200, 'Feliz aniversário! Presente resgatado.'); },
    buy(p, b) { const it = S.shop.find(x => x.id === b.id && x.active); if (!it) throw new E(404, 'Item indisponível.');
      const isBoost = it.boostKind && !it.bundle; if (!isBoost && owns(p, it.id)) throw new E(409, 'Você já possui este item.');
      if (p.points < it.price) throw new E(400, 'Pontos insuficientes.'); if (it.boostKind) addBooster(p, it.boostKind, it.boostMult, it.boostMins, it.name);
      p.points -= it.price; if (!isBoost) { p.owned.push(it.id); (it.bundle || []).forEach(x => owns(p, x) || p.owned.push(x)); }
      log(p, `Comprou ${it.name} por ${it.price} pts`); checkAch(p); return it; },
    equip(p, b) { if (!owns(p, b.id)) throw new E(400, 'Você não possui este item.'); const it = S.shop.find(x => x.id === b.id);
      if (it.category === 'Avatars') p.avatar = it.icon; else if (it.category === 'Titles') p.title = it.name.replace('Título: ', '');
      else if (it.category === 'Profile Frames') p.frame = it.id; else if (['Visual Effects','Cosmetic Items'].includes(it.category)) p.effect = it.id; else throw new E(400, 'Este item não pode ser equipado.'); },
    mission(p, b) { const v = missions(p).find(m => m.id === b.id); if (!v) throw new E(404, 'Missão não encontrada.'); if (v.claimed) throw new E(409, 'Recompensa já resgatada.');
      if (!v.complete) throw new E(400, 'Missão ainda não concluída.'); mp(p, v).claimed = true; grant(p, v.points, v.xp, `Missão concluída: ${v.title} (+${v.points} pts)`);
      p.missionHistory.unshift({ at: now(), text: `${v.title} — +${v.points} pts, +${v.xp} XP` }); return v; },
    redeem(p, b) { const code = String(b.code || '').trim().toUpperCase(), c = S.codes[code]; if (!c || !c.active) throw new E(404, 'Código inválido.');
      if (now() > c.expiresAt) throw new E(400, 'Este código expirou.'); if (p.redeemed[code]) throw new E(409, 'Você já resgatou este código.');
      if (c.maxUses > 0 && c.uses >= c.maxUses) throw new E(400, 'Limite de resgates deste código atingido.');
      if (c.boostKind) addBooster(p, c.boostKind, c.boostMult, c.boostMins, 'Código ' + code);
      c.uses++; p.redeemed[code] = now(); grant(p, c.points, 0, 'Código resgatado: ' + code); track(p, 'redeem', 1); return c; }
  };
  const actionPaths = { '/api/daily/claim': 'daily', '/api/chest/open': 'chest', '/api/birthday/claim': 'birthday', '/api/shop/buy': 'buy', '/api/equip': 'equip', '/api/missions/claim': 'mission', '/api/redeem': 'redeem' };

  function handle(method, path, body, token, adminToken) {
    body = body || {};
    if (path === '/api/register') { const name = String(body.name || '').trim(); if (name.length < 3 || name.length > 16) throw new E(400, 'O nome deve ter entre 3 e 16 caracteres.');
      if (Object.values(S.players).some(p => p.name.toLowerCase() === name.toLowerCase())) throw new E(409, 'Esse nome já está em uso.');
      const p = { id: 'p' + Math.random().toString(36).slice(2, 10), name, avatar: '🎮', title: 'Novato', points: 1000, xp: 0, weeklyPoints: 0, createdAt: now(),
        settings: { sound: true, volume: 70, theme: 'purple', reduceMotion: false, largeText: false } };
      norm(p); log(p, 'Conta criada com 1000 pontos fictícios de boas-vindas.'); const tok = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      S.players[p.id] = p; S.tokens[tok] = p.id; return { token: tok, me: view(p) }; }
    if (path.startsWith('/api/admin/')) {
      if (adminToken !== 'demo-admin') throw new E(403, 'Acesso administrativo negado. (Demo: use o token "demo-admin")');
      return admin(path, body);
    }
    const p = S.players[S.tokens[token]]; if (!p) throw new E(401, 'Sessão inválida. Entre novamente.'); if (p.banned) throw new E(403, 'Conta suspensa.');
    norm(p);
    if (path === '/api/me') return view(p);
    if (path === '/api/dashboard') return { me: view(p), missions: missions(p), daily: daily(p), events: events(), achievementDefs: ACH,
      chest: { readyAt: p.chestReadyAt || 0, points: S.config.chestPoints, xp: S.config.chestXp, hours: S.config.chestHours }, birthdayPoints: S.config.birthdayPoints };
    if (actionPaths[path]) return { result: actions[actionPaths[path]](p, body), me: view(p) };
    if (path.startsWith('/api/games/')) { const r = play(p, path.slice(11), body); r.me = view(p); return r; }
    if (path === '/api/shop') return { items: S.shop.filter(i => i.active), me: view(p) };
    if (path === '/api/missions') return { missions: missions(p), history: p.missionHistory, me: view(p) };
    if (path === '/api/leaderboard') return { me: p.id, rows: Object.values(S.players).filter(q => !q.banned).map(q => { norm(q);
      const last = Object.entries(q.achievements).sort((a, b) => b[1] - a[1])[0];
      return { id: q.id, name: q.name, avatar: q.avatar, title: q.title, level: level(q.xp), points: q.points, weekly: q.weeklyPoints, achievements: Object.keys(q.achievements).length,
        highlight: last ? ACH[last[0]].Icon + ' ' + ACH[last[0]].Name : '', friend: p.friends.includes(q.id) }; }).sort((a, b) => b.points - a.points) };
    if (path.startsWith('/api/players/')) { const q = S.players[path.slice(13)]; if (!q) throw new E(404, 'Jogador não encontrado.'); norm(q);
      return { player: { id: q.id, name: q.name, avatar: q.avatar, title: q.title, frame: q.frame, level: level(q.xp), xp: q.xp, points: q.points, stats: q.stats, achievements: q.achievements },
        mine: { stats: p.stats, level: level(p.xp), points: p.points }, achievementDefs: ACH }; }
    if (path === '/api/friends') { const q = Object.values(S.players).find(x => x.name.toLowerCase() === String(body.name || '').trim().toLowerCase());
      if (!q) throw new E(404, 'Jogador não encontrado.'); if (q.id === p.id) throw new E(400, 'Você não pode adicionar a si mesmo.');
      const i = p.friends.indexOf(q.id); if (i >= 0) { if (body.op === 'remove') { p.friends.splice(i, 1); return view(p); } throw new E(409, 'Já é seu amigo.'); }
      p.friends.push(q.id); return view(p); }
    if (path === '/api/settings') {
      if (body.settings) { if (body.settings.volume < 0 || body.settings.volume > 100) throw new E(400, 'Volume inválido.'); p.settings = body.settings; }
      if (body.birthday !== undefined) { if (body.birthday && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(body.birthday)) throw new E(400, 'Data de aniversário inválida.'); p.birthday = body.birthday; }
      if (body.name !== undefined && body.name !== p.name) { const n = body.name.trim(); if (n.length < 3 || n.length > 16) throw new E(400, 'O nome deve ter entre 3 e 16 caracteres.');
        if (Object.values(S.players).some(q => q.id !== p.id && q.name.toLowerCase() === n.toLowerCase())) throw new E(409, 'Esse nome já está em uso.'); p.name = n; }
      return view(p); }
    throw new E(404, 'Rota não encontrada.');
  }
  function admin(path, b) {
    switch (path) {
      case '/api/admin/overview': { const pl = Object.values(S.players).filter(p => !p.bot);
        return { players: pl.map(p => ({ id: p.id, name: p.name, points: p.points, level: level(p.xp), banned: !!p.banned, createdAt: p.createdAt })), codes: Object.values(S.codes),
          shop: S.shop, missions: S.missions, events: S.events, config: S.config, gamesPlayed: S.gamesPlayed,
          analytics: { players: pl.length, totalPlays: Object.values(S.gamesPlayed).reduce((a, b) => a + b, 0), pointsInCirculation: pl.reduce((a, p) => a + p.points, 0) } }; }
      case '/api/admin/player': { const p = S.players[b.id]; if (!p || p.bot) throw new E(404, 'Jogador não encontrado.'); p.points = Math.max(0, p.points + (b.delta || 0)); if (b.banned !== undefined) p.banned = b.banned; return p; }
      case '/api/admin/code': { const code = String(b.code || '').trim().toUpperCase(); if (code.length < 3 || b.points < 0) throw new E(400, 'Dados do código inválidos.');
        const old = S.codes[code]; S.codes[code] = { ...b, code, uses: old ? old.uses : 0, expiresAt: b.expiresAt ? Date.parse(b.expiresAt) : now() + 30 * 864e5 }; return S.codes[code]; }
      case '/api/admin/shop': { if (!b.id || !b.name || b.price < 0) throw new E(400, 'Item inválido.'); const x = S.shop.find(i => i.id === b.id);
        if (x) { Object.assign(x, { name: b.name, price: b.price, active: b.active, rarity: b.rarity || x.rarity }); return x; }
        const n = { category: 'Cosmetic Items', icon: '🎁', ...b }; S.shop.push(n); return n; }
      case '/api/admin/mission': { if (b.goal < 1) throw new E(400, 'Missão inválida.'); const x = S.missions.find(m => m.id === b.id);
        if (x) { Object.assign(x, { title: b.title, goal: b.goal, points: b.points, xp: b.xp, active: b.active }); return x; }
        const n = { ...b, id: 'm' + Math.random().toString(36).slice(2, 8) }; S.missions.push(n); return n; }
      case '/api/admin/event': { const s = Date.parse(b.start), e = Date.parse(b.end); if (!b.title || !(e > s)) throw new E(400, 'Evento inválido.');
        const n = { id: 'e' + Math.random().toString(36).slice(2, 8), title: b.title, desc: b.desc || '', icon: b.icon || '🎉', start: s, end: e }; S.events.push(n); return n; }
      case '/api/admin/config': { if ((b.loginRewards || []).length !== 7 || b.rewardScale < 10 || b.rewardScale > 300) throw new E(400, 'Configuração inválida.'); S.config = b; return b; }
    }
    throw new E(404, 'Rota não encontrada.');
  }
  window.LocalServer = {
    request(method, path, body, token, adminToken) {
      try { const r = handle(method, path, JSON.parse(JSON.stringify(body || {})), token, adminToken); save(); return JSON.parse(JSON.stringify(r)); }
      catch (e) { if (e instanceof E) { save(); const err = new Error(e.message); err.status = e.code; throw err; } throw e; }
    },
    reset() { try { localStorage.removeItem(KEY) } catch (e) {} }
  };
})();
