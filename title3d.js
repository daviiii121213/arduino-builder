/* ==========================================================================
   DevGenius — título 3D do hero (CSS 3D, sem dependências)

   Cada linha do título vira um bloco 3D rígido:
   - a face da frente é o próprio texto HTML (mesma fonte, tamanho, cor,
     quebra de linha, tradução e acessibilidade);
   - atrás dela, cópias do texto em profundidades crescentes formam a
     extrusão (contexto preserve-3d com perspectiva real);
   - uma borda de luz (rim) e uma sombra suave reagem à inclinação.

   A linha gira e flutua como um bloco só, em torno do próprio centro:
   nenhuma letra ou palavra se move sozinha e a ordem nunca muda.
   As amplitudes foram limitadas pela folga medida entre as linhas
   (cerca de 0,16em), para que uma linha nunca encoste na outra.

   Interação: o mouse inclina as linhas (cada uma com um atraso próprio) e
   desloca o ponto de fuga; no toque, segue o dedo sem bloquear a rolagem.
   Sem interação, tudo volta devagar à posição natural.
   Movimento reduzido: só a profundidade estática, sem animação.
   ========================================================================== */
(function () {
  'use strict';

  var title = document.querySelector('.hero__title');
  var hero = document.querySelector('.hero');
  if (!title || !hero) return;
  var lines = Array.prototype.slice.call(title.querySelectorAll('.line'));
  if (lines.length === 0) return;
  if (!(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d') &&
        CSS.supports('clip-path', 'inset(0)'))) return;

  var root = document.documentElement;
  var reduceQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var smallQ = window.matchMedia('(max-width: 900px)');
  var lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

  /* Parâmetros (em em, para ficar proporcional em qualquer tela) --------- */
  var LAYERS = smallQ.matches || lowEnd ? 8 : 14; // fatias da extrusão
  var DEPTH = 0.15;        // profundidade da extrusão
  var PERSP = 11;          // distância da câmera (perspectiva)
  var VP_DROP = 0.85;      // ponto de fuga abaixo da última linha
  var VP_SHIFT_X = 1.1;    // paralaxe do ponto de fuga com o cursor
  var VP_SHIFT_Y = 0.35;
  var TILT_Y = 4.6;        // inclinação máxima pelo cursor (graus)
  var TILT_X = 3.4;
  var TOUCH_GAIN = 0.6;    // no toque a inclinação é menor (leitura)
  var MAX_DRX = 1.6;       // diferença máxima de inclinação entre linhas vizinhas
  var MAX_DRY = 2.2;
  var IDLE_MS = 2400;      // sem mover o cursor: volta ao natural
  var INTRO_MAX_MS = 6000; // limite de espera pela entrada do título (CSS)

  // Cada linha com um ritmo um pouco diferente (períodos em segundos, fases, ganhos).
  var MOTION = [
    { p: 1.00, ph: 0.0, gain: 1.00, w: 7.4 },
    { p: 1.09, ph: 1.7, gain: 0.95, w: 6.9 },
    { p: 0.93, ph: 3.1, gain: 0.91, w: 6.4 },
    { p: 1.15, ph: 4.4, gain: 0.97, w: 6.0 }
  ];
  var TAU = Math.PI * 2;
  // Luz vinda de cima, da esquerda e da frente (y para baixo, como no CSS).
  var LIGHT = (function (v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })([-0.35, -0.55, 0.76]);
  var REST_LAMBERT = LIGHT[2];

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var r3 = function (v) { return Math.round(v * 1000) / 1000; };

  /* 1. Monta a extrusão --------------------------------------------------- */
  var L = lines.map(function (line, i) {
    var face = line.firstElementChild;
    var text = face ? face.textContent : '';
    var depth = document.createElement('span');
    depth.className = 'line__depth' + (face && face.classList.contains('hero__accent') ? ' is-accent' : '');
    depth.setAttribute('aria-hidden', 'true');

    var make = function (cls, zEm) {
      var el = document.createElement('span');
      var inner = document.createElement('span');
      el.className = cls;
      // Texto via CSS (::before): fica fora do textContent/innerText do h1,
      // então busca, copiar/colar e leitores de tela leem o título uma vez só.
      inner.setAttribute('data-t', text);
      el.appendChild(inner);
      el.style.setProperty('--z', zEm + 'em');
      depth.appendChild(el);
      return el;
    };
    var shadow = make('line__shadow', -DEPTH * 1.6);
    for (var k = LAYERS; k >= 1; k--) {
      var f = k / LAYERS;
      var layer = make('line__layer', r3(-DEPTH * f));
      // Mais claro perto da face, quase o fundo lá atrás.
      layer.style.setProperty('--mix', (24 - 21 * Math.pow(f, 0.8)).toFixed(1) + '%');
      layer.style.setProperty('--d', String(Math.round((1 - f) * 260 + i * 70)));
    }
    var rim = make('line__rim', r3(-DEPTH * 0.55 / LAYERS));
    line.appendChild(depth);

    return {
      line: line, face: face, depth: depth, rim: rim, shadow: shadow, m: MOTION[i % MOTION.length],
      // geometria (px, coordenadas locais da linha)
      x: 0, y: 0, px: 0, py: 0,
      // molas da inclinação pelo cursor
      rx: 0, ry: 0, vrx: 0, vry: 0
    };
  });

  /* 2. Medidas (offset* não são afetados pelos transforms) ---------------- */
  var em = 16, P = 176, vx0 = 0, vy0 = 0, titleBox = { x: 0, y: 0, w: 1, h: 1 };
  function measure() {
    em = parseFloat(getComputedStyle(title).fontSize) || 16;
    P = PERSP * em;
    var left = Infinity, maxW = 0;
    L.forEach(function (o) {
      o.x = o.line.offsetLeft;
      o.y = o.line.offsetTop;
      var fx = o.face.offsetLeft, fy = o.face.offsetTop, fw = o.face.offsetWidth, fh = o.face.offsetHeight;
      o.px = fx + fw / 2;
      o.py = fy + fh * 0.52;
      left = Math.min(left, o.x + fx);
      maxW = Math.max(maxW, fw);
    });
    var last = L[L.length - 1].line;
    vx0 = left + maxW / 2;
    vy0 = last.offsetTop + last.offsetHeight + VP_DROP * em;
    var r = title.getBoundingClientRect();
    titleBox = { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
    if (mode !== 'off') render(now(), true);
  }

  /* 3. Estado e entrada --------------------------------------------------- */
  var mode = 'off';      // off | static | live
  var liveSince = 0;
  var pointer = { nx: 0, ny: 0, gain: 1, last: -1e9, touching: false, inside: false };
  var vp = { x: 0, y: 0, vx: 0, vy: 0 };
  var scrollP = 0;
  var heroVisible = true;
  var raf = 0, lastT = 0;
  var now = function () { return performance.now(); };

  function enable() {
    if (mode !== 'off') return;
    measure();
    title.classList.add('title-3d');
    mode = reduceQ.matches ? 'static' : 'live';
    liveSince = now();
    L.forEach(function (o) { o.rx = o.ry = o.vrx = o.vry = 0; });
    vp.x = vp.y = vp.vx = vp.vy = 0;
    render(liveSince, true);
    // Liga a profundidade num segundo quadro, para a transição de opacidade acontecer.
    requestAnimationFrame(function () { title.classList.add('title-3d--lit'); });
    if (mode === 'live') start();
  }

  function disable() {
    if (mode === 'off') return;
    mode = 'off';
    stop();
    title.classList.remove('title-3d', 'title-3d--lit');
    L.forEach(function (o) {
      o.line.style.transform = '';
      o.rim.style.opacity = '';
      o.shadow.style.opacity = '';
      o.shadow.style.transform = '';
    });
  }

  // Só liga quando a entrada das quatro linhas (translateY dentro do overflow)
  // terminou de verdade. Em aparelhos lentos ela pode começar bem depois do
  // is-ready, então nada de tempo fixo: confere o estado de cada linha.
  var introTimer = 0;
  function introFinished() {
    return L.every(function (o) {
      var tf = getComputedStyle(o.face).transform;
      return tf === 'none' || tf === 'matrix(1, 0, 0, 1, 0, 0)';
    });
  }
  function syncWithIntro() {
    clearTimeout(introTimer);
    if (!root.classList.contains('is-ready')) { disable(); return; }
    if (reduceQ.matches) { enable(); return; }
    var started = now();
    (function check() {
      if (!root.classList.contains('is-ready')) return;
      // Folga de um quadro depois do fim, e limite de segurança.
      if (introFinished() || now() - started > INTRO_MAX_MS) introTimer = setTimeout(enable, 60);
      else introTimer = setTimeout(check, 120);
    })();
  }

  /* 4. Quadro ------------------------------------------------------------- */
  function render(t, force) {
    var dt = Math.min(0.05, Math.max(0, (t - (lastT || t)) / 1000));
    lastT = t;
    var live = mode === 'live';
    var s = live ? (t - liveSince) / 1000 : 0;
    // Envelope: o movimento ambiente cresce suavemente ao ligar.
    var env = live ? 1 - Math.exp(-s / 0.9) : 0;

    // Alvo do cursor (zera depois de um tempo parado, ou quando sai da janela).
    var idle = !pointer.touching && (t - pointer.last > IDLE_MS || !pointer.inside);
    var tnx = live && !idle ? pointer.nx * pointer.gain : 0;
    var tny = live && !idle ? pointer.ny * pointer.gain : 0;

    // Ponto de fuga com mola própria (paralaxe da câmera).
    if (live) {
      var wv = idle ? 2.6 : 4.2;
      vp.vx += (wv * wv * (tnx - vp.x) - 2 * 0.95 * wv * vp.vx) * dt;
      vp.vy += (wv * wv * (tny - vp.y) - 2 * 0.95 * wv * vp.vy) * dt;
      vp.x += vp.vx * dt;
      vp.y += vp.vy * dt;
    }
    // Borda de luz e sombra entram junto com a extrusão.
    var fade = mode === 'static' ? 1 : clamp((t - liveSince) / 900, 0, 1);
    var vx = vx0 - vp.x * VP_SHIFT_X * em;
    var vy = vy0 - vp.y * VP_SHIFT_Y * em;

    var prevRx = null, prevRy = null;
    for (var i = 0; i < L.length; i++) {
      var o = L[i], m = o.m;
      // Inclinação pelo cursor: mola amortecida, mais lenta para voltar.
      if (live) {
        var w = idle ? m.w * 0.5 : m.w, z = 0.86;
        var try_ = tnx * TILT_Y * m.gain, trx = -tny * TILT_X * m.gain;
        o.vry += (w * w * (try_ - o.ry) - 2 * z * w * o.vry) * dt;
        o.vrx += (w * w * (trx - o.rx) - 2 * z * w * o.vrx) * dt;
        o.ry += o.vry * dt;
        o.rx += o.vrx * dt;
      }

      // Flutuação ambiente: uma onda comum (quase em fase entre as linhas)
      // e uma parcela pequena de cada linha. Deslocamento relativo entre
      // linhas vizinhas fica muito abaixo da folga medida.
      var a = env;
      var fy = a * em * (0.016 * Math.sin(TAU * s / 7.6 - i * 0.22) + 0.005 * Math.sin(TAU * s / (5.3 * m.p) + m.ph));
      var fz = a * em * 0.03 * Math.sin(TAU * s / (9.1 * m.p) + m.ph * 0.7);
      var rx = o.rx + a * 1.35 * Math.sin(TAU * s / (8.4 * m.p) + m.ph) + scrollP * 7 * (1 - i * 0.1);
      var ry = o.ry + a * 2.2 * Math.sin(TAU * s / (11.3 * m.p) + m.ph * 1.3);
      // Garantia de integridade: linhas vizinhas nunca ficam mais inclinadas uma
      // em relação à outra do que MAX_DRX/MAX_DRY (testado no pior caso), seja
      // qual for a soma de ambiente, cursor, atraso das molas e rolagem.
      if (prevRx !== null) {
        rx = clamp(rx, prevRx - MAX_DRX, prevRx + MAX_DRX);
        ry = clamp(ry, prevRy - MAX_DRY, prevRy + MAX_DRY);
      }
      prevRx = rx; prevRy = ry;
      var rz = a * 0.2 * Math.sin(TAU * s / (12.7 * m.p) + m.ph * 0.6) + ry * 0.02;

      // Perspectiva com o ponto de fuga comum a todas as linhas; rotação em
      // torno do centro do texto da própria linha.
      var ax = vx - o.x, ay = vy - o.y;
      o.line.style.transform =
        'translate3d(' + r3(ax) + 'px,' + r3(ay) + 'px,0) perspective(' + r3(P) + 'px) ' +
        'translate3d(' + r3(o.px - ax) + 'px,' + r3(o.py - ay + fy) + 'px,' + r3(fz) + 'px) ' +
        'rotateX(' + r3(rx) + 'deg) rotateY(' + r3(ry) + 'deg) rotateZ(' + r3(rz) + 'deg) ' +
        'translate3d(' + r3(-o.px) + 'px,' + r3(-o.py) + 'px,0)';

      // Luz: quanto mais a face se volta para a luz, mais acende a borda.
      var rxr = rx * Math.PI / 180, ryr = ry * Math.PI / 180;
      var n0 = Math.sin(ryr), n1 = -Math.sin(rxr) * Math.cos(ryr), n2 = Math.cos(rxr) * Math.cos(ryr);
      var lam = n0 * LIGHT[0] + n1 * LIGHT[1] + n2 * LIGHT[2];
      o.rim.style.opacity = r3(fade * clamp(0.3 + (lam - REST_LAMBERT) * 7, 0.06, 0.85));
      // Sombra: fica para trás na flutuação (paralaxe) e clareia quando a linha sobe.
      var lift = -fy / em; // positivo quando sobe
      o.shadow.style.opacity = r3(fade * clamp(0.5 - lift * 6, 0.22, 0.62));
      o.shadow.style.transform = 'translate3d(0,' + r3((0.07 + lift * 0.55) * em - fy * 0.6) + 'px,' + r3(-DEPTH * 1.6 * em) + 'px)';
    }
    if (force) return;
  }

  function frame(t) {
    raf = 0;
    if (mode !== 'live' || !heroVisible || document.hidden) return;
    render(t);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && mode === 'live' && heroVisible) { lastT = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  /* 5. Entrada do usuário (sempre passiva: a rolagem nunca é bloqueada) ---- */
  function aim(clientX, clientY, gain) {
    var cx = titleBox.x - window.scrollX + titleBox.w * 0.42;
    var cy = titleBox.y - window.scrollY + titleBox.h * 0.5;
    pointer.nx = clamp((clientX - cx) / (window.innerWidth * 0.5), -1, 1);
    pointer.ny = clamp((clientY - cy) / (window.innerHeight * 0.5), -1, 1);
    pointer.gain = gain;
    pointer.last = now();
    pointer.inside = true;
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') aim(e.clientX, e.clientY, 1);
  }, { passive: true });
  document.addEventListener('mouseleave', function () { pointer.inside = false; });
  window.addEventListener('blur', function () { pointer.inside = false; pointer.touching = false; });

  // Toque: só dentro do hero. Segue o dedo enquanto encosta e volta ao soltar.
  hero.addEventListener('touchstart', function (e) {
    var tt = e.touches[0];
    if (!tt) return;
    pointer.touching = true;
    aim(tt.clientX, tt.clientY, TOUCH_GAIN);
  }, { passive: true });
  hero.addEventListener('touchmove', function (e) {
    var tt = e.touches[0];
    if (tt) aim(tt.clientX, tt.clientY, TOUCH_GAIN);
  }, { passive: true });
  var release = function () { pointer.touching = false; pointer.inside = false; };
  hero.addEventListener('touchend', release, { passive: true });
  hero.addEventListener('touchcancel', release, { passive: true });

  // Rolagem: as linhas deitam um pouco para trás ao sair do hero.
  window.addEventListener('scroll', function () {
    scrollP = clamp(window.scrollY / Math.max(1, hero.offsetHeight), 0, 1);
  }, { passive: true });

  /* 6. Ciclo de vida ------------------------------------------------------ */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      if (heroVisible) start(); else stop();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (mode !== 'off') measure(); }).observe(title);
  window.addEventListener('resize', function () { if (mode !== 'off') measure(); }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (mode !== 'off') measure(); });

  var onReduce = function () { if (mode !== 'off') { disable(); enable(); } };
  if (reduceQ.addEventListener) reduceQ.addEventListener('change', onReduce);

  // Segue a entrada do hero (classe is-ready) inclusive quando a abertura é repetida.
  new MutationObserver(function () {
    var ready = root.classList.contains('is-ready');
    if (ready !== syncWithIntro.ready) { syncWithIntro.ready = ready; syncWithIntro(); }
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  syncWithIntro.ready = root.classList.contains('is-ready');
  if (syncWithIntro.ready) syncWithIntro();

  /* 7. Depuração (só com ?title3d=debug): congela o tempo para os testes --- */
  if (/[?&]title3d=debug\b/.test(location.search)) {
    window.__title3d = {
      lines: L,
      // Desenha o instante s (segundos desde a entrada) com o cursor em (nx, ny).
      pose: function (s, nx, ny, sp) {
        stop();
        mode = 'live';
        liveSince = 0;
        scrollP = sp || 0;
        L.forEach(function (o) { o.rx = -(ny || 0) * TILT_X * o.m.gain; o.ry = (nx || 0) * TILT_Y * o.m.gain; });
        vp.x = nx || 0; vp.y = ny || 0;
        pointer.inside = false; // sem molas: usa os valores acima
        lastT = s * 1000;
        render(s * 1000, true);
      },
      // Pose com linhas em ângulos diferentes (atraso das molas no pior caso).
      poseLag: function (s, angles) {
        stop();
        mode = 'live';
        liveSince = 0;
        L.forEach(function (o, i) { o.rx = angles[i][0]; o.ry = angles[i][1]; o.vrx = o.vry = 0; });
        lastT = s * 1000;
        render(s * 1000, true);
      },
      resume: function () { mode = 'live'; liveSince = now(); start(); },
      measure: measure
    };
  }
})();
