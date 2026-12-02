/* VIRTUAL BET — the 8 games. All outcomes and rewards come from the server (or demo server). */
const GameHelp = {
  dice: 'Escolha se a soma de dois dados será <b>maior que 7</b>, <b>menor que 7</b> ou <b>exatamente 7</b>. Os dados são rolados pelo servidor. Acertar "maior/menor" rende 40 pts; acertar "7" (mais difícil) rende 140 pts. Errar não tira pontos.',
  coin: 'Escolha de 1 a 5 previsões (cara/coroa). Se acertar <b>todas</b>, a recompensa dobra a cada lançamento extra: 25, 50, 100, 200, 400 pts. Você também ganha XP por cada acerto. Nada é apostado.',
  rps: 'Pedra vence tesoura, tesoura vence papel, papel vence pedra. Vitória: 50 pts. Empate: 10 pts.',
  mines: 'Revele casas sem minas. Cada número mostra quantas minas existem ao redor. Use lógica! Pontos por casa revelada × dificuldade, bônus ao limpar todo o campo. Se encontrar uma mina, você mantém metade dos pontos da rodada. Pode encerrar a qualquer momento.',
  memory: 'Vire duas cartas por vez e encontre todos os pares. Quanto menos jogadas, maior a recompensa. Uma partida perfeita desbloqueia uma conquista.',
  number: 'Descubra o número secreto. A cada palpite o servidor diz se é maior ou menor. Menos tentativas = mais pontos.',
  reflex: 'Clique em "Começar" e espere a área ficar <b>verde</b>, então clique o mais rápido possível. 5 rodadas. Se sua média ficar abaixo da meta da dificuldade, você vence. Clicar antes da hora reinicia a rodada.',
  cards: 'Uma carta (A–K) é exibida. Diga se a próxima será maior ou menor. Cada acerto aumenta a sequência; a recompensa cresce com o quadrado da sequência. Sequência de 3+ conta como vitória. Pare quando quiser — nada é perdido.'
};

const g = (id, b) => API.post('/api/games/' + id, b);
const pickDiff = (cur = 'easy') => `<div class="tabs" style="justify-content:center">${DIFFS.map(([k, n]) => `<button data-d="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
function bindDiff(st, cb) { st.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { st.querySelectorAll('[data-d]').forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.d); }); }
function showResult(st, r, title, extra, again) {
  st.innerHTML = `${extra || ''}${rewardModal(r.reward, title)}<div class="row" style="justify-content:center"><button class="btn gold" id="again">Jogar novamente</button><a class="btn ghost" href="#games">Outros jogos</a></div>`;
  $('#again', st).onclick = again;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const Games = {
  dice(st) {
    st.innerHTML = `<div class="row"><div class="die" id="d1">?</div><div class="die" id="d2">?</div></div><p class="muted">A soma será…</p>
      <div class="row" style="justify-content:center"><button class="btn" data-g="low">Menor que 7</button><button class="btn gold" data-g="seven">Exatamente 7</button><button class="btn" data-g="high">Maior que 7</button></div>`;
    st.querySelectorAll('[data-g]').forEach(b => b.onclick = async () => {
      st.querySelectorAll('[data-g]').forEach(x => x.disabled = true); ['#d1', '#d2'].forEach(s => $(s, st).classList.add('rolling')); sound(400);
      const [r] = await Promise.all([call(() => g('dice', { action: 'play', guess: b.dataset.g })), sleep(700)]);
      if (!r) return Games.dice(st);
      const face = n => '⚀⚁⚂⚃⚄⚅'[n - 1];
      showResult(st, r, r.reward.win ? 'Acertou!' : 'Não foi dessa vez', `<div class="row" style="justify-content:center"><div class="die">${face(r.dice[0])}</div><div class="die">${face(r.dice[1])}</div></div><p>Soma: <b>${r.dice[0] + r.dice[1]}</b></p>`, () => Games.dice(st));
    });
  },
  coin(st) {
    let calls = ['cara'];
    const draw = () => { st.innerHTML = `<div class="coin">🪙</div><p class="muted">Suas previsões (${calls.length}) — recompensa se acertar todas: <b class="gold">${25 * 2 ** (calls.length - 1)} pts</b></p>
      <div class="row" style="justify-content:center">${calls.map((c, i) => `<button class="btn ghost" data-i="${i}">${i + 1}. ${c === 'cara' ? '🙂 Cara' : '👑 Coroa'}</button>`).join('')}</div>
      <div class="row" style="justify-content:center"><button class="btn ghost sm" id="rm" ${calls.length < 2 ? 'disabled' : ''}>− Remover</button><button class="btn ghost sm" id="add" ${calls.length > 4 ? 'disabled' : ''}>+ Adicionar lançamento</button></div>
      <button class="btn gold" id="go">Lançar moedas</button>`;
      st.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { calls[b.dataset.i] = calls[b.dataset.i] === 'cara' ? 'coroa' : 'cara'; draw(); });
      $('#add', st).onclick = () => { calls.push('cara'); draw(); }; $('#rm', st).onclick = () => { calls.pop(); draw(); };
      $('#go', st).onclick = async () => { $('#go', st).disabled = true; $('.coin', st).classList.add('flip'); sound(700);
        const [r] = await Promise.all([call(() => g('coin', { action: 'play', calls })), sleep(900)]); if (!r) return draw();
        showResult(st, r, `${r.hits}/${calls.length} acertos`, `<div class="row" style="justify-content:center">${r.results.map((x, i) => `<div class="coin" style="width:60px;height:60px;${x === calls[i] ? '' : 'filter:grayscale(1);opacity:.6'}">${x === 'cara' ? '🙂' : '👑'}</div>`).join('')}</div>`, () => Games.coin(st)); };
    }; draw();
  },
  rps(st) {
    const ic = { pedra: '✊', papel: '✋', tesoura: '✌️' };
    st.innerHTML = `<div class="big">🤖</div><p class="muted">Escolha sua jogada</p><div class="row" style="justify-content:center">${Object.entries(ic).map(([k, i]) => `<button class="btn ghost" style="font-size:40px;padding:14px 22px" data-m="${k}" title="${k}">${i}</button>`).join('')}</div>`;
    st.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { st.querySelectorAll('[data-m]').forEach(x => x.disabled = true); $('.big', st).classList.add('rolling');
      const [r] = await Promise.all([call(() => g('rps', { action: 'play', move: b.dataset.m })), sleep(600)]); if (!r) return Games.rps(st);
      const t = { vitoria: 'Você venceu!', empate: 'Empate!', derrota: 'A CPU venceu' }[r.outcome];
      showResult(st, r, t, `<div class="row" style="justify-content:center;font-size:56px;gap:30px"><span>${ic[b.dataset.m]}</span><span class="muted" style="font-size:20px">vs</span><span>${ic[r.cpu]}</span></div>`, () => Games.rps(st)); });
  },
  mines(st, diff = 'medium') {
    st.innerHTML = `${pickDiff(diff)}<button class="btn gold" id="go">Iniciar campo</button>`;
    bindDiff(st, d => diff = d);
    $('#go', st).onclick = async () => { const r = await call(() => g('mines', { action: 'start', difficulty: diff })); if (!r) return;
      const n = r.size; let busy = false;
      st.innerHTML = `<div class="row between" style="width:min(100%,460px)"><span>💣 ${r.mines} minas</span><span>Reveladas: <b id="op">0</b></span></div>
        <div class="mgrid" style="grid-template-columns:repeat(${n},1fr);width:min(100%,${n * 58}px)">${Array.from({ length: n * n }, (_, i) => `<button class="mcell" data-c="${i}"></button>`).join('')}</div>
        <button class="btn ghost" id="stop">Encerrar e receber</button>`;
      const end = res => { (res.minesAt || []).forEach(m => { const c = $(`[data-c="${m}"]`, st); c.classList.add('mine'); c.textContent = '💣'; });
        st.querySelectorAll('.mcell').forEach(c => c.disabled = true); const grid = $('.mgrid', st).outerHTML;
        setTimeout(() => showResult(st, res, res.cleared ? 'Campo limpo!' : res.hit ? 'Boom! 💥' : 'Rodada encerrada', `<div style="width:min(100%,${n * 40}px)">${grid}</div>`, () => Games.mines(st, diff)), res.hit ? 900 : 300); };
      st.querySelectorAll('.mcell').forEach(c => c.onclick = async () => { if (busy) return; busy = true;
        const res = await call(() => g('mines', { action: 'reveal', cell: +c.dataset.c })); busy = false; if (!res) return;
        if (res.cell !== undefined) { c.classList.add('open'); c.disabled = true; c.textContent = res.adjacent || ''; c.style.color = ['', '#60a5fa', '#34d399', '#f87171', '#c084fc', '#F5C451'][res.adjacent] || '#fff'; sound(520 + res.adjacent * 60, .05); }
        $('#op', st).textContent = res.opened; if (res.done) { if (res.hit) sound(120, .4); end(res); } });
      $('#stop', st).onclick = async () => { const res = await call(() => g('mines', { action: 'stop' })); if (res) end(res); };
    };
  },
  memory(st, diff = 'easy') {
    st.innerHTML = `${pickDiff(diff)}<button class="btn gold" id="go">Embaralhar e começar</button>`;
    bindDiff(st, d => diff = d);
    $('#go', st).onclick = () => {
      const pairs = { easy: 6, medium: 8, hard: 10, expert: 12 }[diff], icons = ['🍒', '🚀', '👾', '💎', '🎧', '🦊', '🍀', '⚽', '🌙', '🔥', '🎯', '🐙'].slice(0, pairs);
      const deck = [...icons, ...icons].sort(() => Math.random() - .5); let open = [], done = 0, moves = 0, lock = false; const t0 = Date.now();
      const cols = pairs <= 6 ? 4 : pairs <= 8 ? 4 : 6;
      st.innerHTML = `<div class="row" style="gap:20px"><span>Jogadas: <b id="mv">0</b></span><span>Pares: <b id="pr">0</b>/${pairs}</span></div><div class="mem" style="grid-template-columns:repeat(${cols},1fr)">${deck.map((c, i) => `<button data-i="${i}">${c}</button>`).join('')}</div>`;
      st.querySelectorAll('.mem button').forEach(b => b.onclick = async () => {
        if (lock || b.classList.contains('up') || b.classList.contains('done')) return; b.classList.add('up'); open.push(b); sound(600, .04);
        if (open.length < 2) return; moves++; $('#mv', st).textContent = moves; const [a, c] = open; open = [];
        if (deck[a.dataset.i] === deck[c.dataset.i]) { a.classList.add('done'); c.classList.add('done'); done++; $('#pr', st).textContent = done; sound(900, .08);
          if (done === pairs) { const secs = (Date.now() - t0) / 1000; const r = await call(() => g('memory', { action: 'submit', difficulty: diff, moves, seconds: secs }));
            if (r) showResult(st, r, r.score >= 1000 ? 'Memória perfeita!' : 'Todos os pares!', `<p>${moves} jogadas · ${secs.toFixed(1)}s · eficiência ${Math.round(r.score / 10)}%</p>`, () => Games.memory(st, diff)); else Games.memory(st, diff); }
        } else { lock = true; setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }, 700); }
      });
    };
  },
  async number(st, diff = 'easy') {
    st.innerHTML = `${pickDiff(diff)}<button class="btn gold" id="go">Novo número secreto</button>`;
    bindDiff(st, d => diff = d);
    $('#go', st).onclick = async () => { const r = await call(() => g('number', { action: 'start', difficulty: diff })); if (!r) return;
      let lo = 1, hi = r.max;
      st.innerHTML = `<div class="big">🔢</div><p>Número entre <b>1</b> e <b>${r.max}</b> · ${r.maxTries} tentativas</p><p class="muted" id="hint">Faixa possível: ${lo} – ${hi}</p>
        <form class="row" id="nf" style="justify-content:center"><input class="input" type="number" id="ng" min="1" max="${r.max}" style="width:140px" required autofocus><button class="btn">Chutar</button></form><div class="small muted" id="hist"></div>`;
      $('#nf', st).onsubmit = async e => { e.preventDefault(); const v = +$('#ng', st).value; const res = await call(() => g('number', { action: 'guess', guess: v })); if (!res) return;
        if (res.done) return showResult(st, res, res.hint === 'acertou' ? `Acertou em ${res.tries} tentativas!` : `Era ${res.secret}`, '', () => Games.number(st, diff));
        if (res.hint === 'maior') lo = Math.max(lo, v + 1); else hi = Math.min(hi, v - 1); sound(res.hint === 'maior' ? 700 : 500);
        $('#hint', st).innerHTML = `<b class="gold">${v} → o número é ${res.hint.toUpperCase()}</b> · faixa: ${lo} – ${hi} · tentativa ${res.tries}/${r.maxTries}`;
        $('#hist', st).textContent += (res.hint === 'maior' ? '↑' : '↓') + v + '  '; $('#ng', st).value = ''; $('#ng', st).focus(); };
    };
  },
  reflex(st, diff = 'medium') {
    const target = { easy: 450, medium: 380, hard: 320, expert: 270 };
    st.innerHTML = `${pickDiff(diff)}<p class="muted" id="tg">Meta: média ≤ ${target[diff]} ms</p><button class="btn gold" id="go">Começar</button>`;
    bindDiff(st, d => { diff = d; $('#tg', st).textContent = `Meta: média ≤ ${target[d]} ms`; });
    $('#go', st).onclick = () => { const times = []; let state = 'wait', t0 = 0, timer;
      st.innerHTML = `<p>Rodada <b id="rd">1</b>/5 · <span class="muted" id="ts"></span></p><button class="reflex-pad" id="pad"></button>`;
      const pad = $('#pad', st);
      const arm = () => { state = 'wait'; pad.style.background = '#7f1d1d'; pad.textContent = 'Aguarde o verde…'; timer = setTimeout(() => { state = 'go'; t0 = performance.now(); pad.style.background = '#059669'; pad.textContent = 'CLIQUE!'; }, 900 + Math.random() * 2200); };
      pad.onclick = async () => {
        if (state === 'wait') { clearTimeout(timer); pad.textContent = 'Cedo demais! Reiniciando…'; sound(150, .2); setTimeout(arm, 800); state = 'x'; return; }
        if (state !== 'go') return; const ms = Math.round(performance.now() - t0); times.push(Math.max(ms, 100)); state = 'x'; sound(900, .05);
        pad.style.background = '#312e81'; pad.textContent = ms + ' ms'; $('#ts', st).textContent = times.map(t => t + 'ms').join(' · ');
        if (times.length < 5) { $('#rd', st).textContent = times.length + 1; setTimeout(arm, 900); return; }
        const r = await call(() => g('reflex', { action: 'submit', difficulty: diff, times })); if (!r) return Games.reflex(st, diff);
        showResult(st, r, r.reward.win ? 'Reflexos afiados!' : 'Quase lá!', `<p>Média: <b class="gold">${r.avg} ms</b> (meta ${r.target} ms)</p>`, () => Games.reflex(st, diff));
      }; arm(); };
  },
  cards(st, diff = 'medium') {
    const name = n => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[n] || n;
    st.innerHTML = `${pickDiff(diff)}<button class="btn gold" id="go">Distribuir carta</button>`;
    bindDiff(st, d => diff = d);
    $('#go', st).onclick = async () => { const r = await call(() => g('cards', { action: 'start', difficulty: diff })); if (!r) return;
      let streak = 0, busy = false; const suit = () => ['♠', '♥', '♦', '♣'][Math.floor(Math.random() * 4)];
      const draw = c => { const s = suit(); st.innerHTML = `<p>Sequência: <b class="gold">${streak}</b> · prêmio atual: <b class="gold">${Math.floor(streak * streak * 6 * { easy: 1, medium: 1.5, hard: 2, expert: 3 }[diff])} pts</b></p>
        <div class="playing-card" style="color:${'♥♦'.includes(s) ? '#dc2626' : '#111'}">${name(c)}${s}</div>
        <div class="row" style="justify-content:center"><button class="btn" data-h="lower">⬇ Menor</button><button class="btn" data-h="higher">⬆ Maior</button></div><button class="btn ghost sm" id="stop">Parar e receber</button>`;
        st.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => { if (busy) return; busy = true; const res = await call(() => g('cards', { action: 'guess', guess: b.dataset.h })); busy = false; if (!res) return;
          if (res.done) return showResult(st, res, res.correct ? 'Sequência máxima!' : `Sequência final: ${res.streak}`, `<div class="playing-card">${name(res.card)}</div>`, () => Games.cards(st, diff));
          streak = res.streak; sound(700 + streak * 40); draw(res.card); });
        $('#stop', st).onclick = async () => { const res = await call(() => g('cards', { action: 'stop' })); if (res) showResult(st, res, `Sequência: ${res.streak}`, '', () => Games.cards(st, diff)); };
      }; draw(r.card); };
  }
};
