/* ==========================================================================
   DevGenius — scripts do site (JavaScript puro, sem dependências)

   Sumário
   1. Configuração (projetos e formulário) ← edite aqui para atualizar o site
   2. Utilitários
   3. Navegação
   4. Animações de revelação
   5. Objeto 3D do hero (WebGL)
   6. Interações 3D (tilt, parallax, botões magnéticos)
   7. Visual de evolução (Sobre)
   8. Portfólio
  10. Globo do contato
  11. Formulário e cópia de telefone
  12. Inicialização
   ========================================================================== */
{
  'use strict';

  /* 1. Configuração ------------------------------------------------------ */

  /**
   * Formulário de contato via WhatsApp.
   * whatsapp: número no formato internacional, só dígitos (55 + DDD + número).
   * Ao enviar, o formulário monta a mensagem e abre a conversa no WhatsApp;
   * o visitante confirma o envio no próprio aplicativo.
   */
  const CONTACT_CONFIG = {
    whatsapp: '553499500781'
  };

  /**
   * Portfólio. Para adicionar um projeto, copie um objeto e ajuste os campos.
   *  - category: 'sites' | 'sistemas' | 'especiais'
   *  - status:   'real' (projeto existente da DevGenius) | 'conceito' (estudo de demonstração)
   *  - url:      endereço publicado (deixe null se não houver link público)
   *  - image:    tela 16:10 exibida dentro da moldura de notebook
   *  - stage:    cor da luz de fundo do cartão
   */
  const PROJECTS = [
    {
      id: 'site-devgenius',
      title: 'Site institucional DevGenius',
      category: 'sites',
      status: 'real',
      image: 'assets/images/projetos/site-devgenius.svg',
      alt: 'Tela do site da DevGenius com título em destaque e anel 3D cromado',
      stage: 'rgba(67, 140, 255, .45)',
      summary: 'O site que você está navegando: uma identidade digital imersiva com objeto 3D renderizado em tempo real.',
      description: 'Projeto da própria DevGenius para apresentar a marca, a história, as soluções e os parceiros. Foi construído com HTML, CSS e JavaScript puros, sem frameworks, priorizando desempenho, acessibilidade e uma experiência visual marcante.',
      highlights: [
        'Objeto 3D metálico renderizado em WebGL que reage ao movimento do mouse',
        'Navegação com indicação da seção ativa e menu móvel animado',
        'Animações que respeitam a preferência de movimento reduzido',
        'Layout responsivo pensado para celular, tablet e desktop'
      ],
      tech: ['HTML5', 'CSS3', 'JavaScript', 'WebGL', 'SVG'],
      url: null
    },
    {
      id: 'painel-gestao',
      title: 'Painel de gestão inteligente',
      category: 'sistemas',
      status: 'conceito',
      image: 'assets/images/projetos/painel-gestao.svg',
      alt: 'Tela conceitual de painel administrativo com indicadores, gráfico de desempenho e metas',
      stage: 'rgba(0, 200, 255, .35)',
      summary: 'Estudo de painel administrativo com indicadores, gráficos e metas em uma interface clara.',
      description: 'Conceito de sistema web para acompanhar indicadores de um negócio em um só lugar. Os números exibidos na tela são fictícios e servem apenas para demonstrar a organização da interface.',
      highlights: [
        'Cartões de indicadores com tendência resumida',
        'Gráficos de desempenho, metas e canais',
        'Navegação lateral para módulos do sistema'
      ],
      tech: ['HTML5', 'CSS3', 'JavaScript', 'Visualização de dados'],
      url: null
    },
    {
      id: 'landing-lancamento',
      title: 'Landing page de lançamento',
      category: 'sites',
      status: 'conceito',
      image: 'assets/images/projetos/landing-lancamento.svg',
      alt: 'Tela conceitual de landing page de produto com contagem regressiva e botão de reserva',
      stage: 'rgba(67, 140, 255, .4)',
      summary: 'Estudo de página de campanha com produto em destaque, contagem regressiva e chamada para ação.',
      description: 'Conceito de landing page para divulgar o lançamento de um produto fictício, com foco em uma única ação: a reserva. A marca e o produto exibidos foram criados apenas para esta demonstração.',
      highlights: [
        'Hierarquia visual direcionada para a conversão',
        'Contagem regressiva e chamada para ação em destaque',
        'Composição de produto com iluminação e profundidade'
      ],
      tech: ['HTML5', 'CSS3', 'JavaScript'],
      url: null
    },
    {
      id: 'monitor-iot',
      title: 'Monitor IoT com microcontrolador',
      category: 'especiais',
      status: 'conceito',
      image: 'assets/images/projetos/monitor-iot.svg',
      alt: 'Tela conceitual de monitoramento com medidores de temperatura, umidade e luminosidade',
      stage: 'rgba(0, 200, 255, .4)',
      summary: 'Estudo que une eletrônica e web: leituras de sensores exibidas em um painel em tempo real.',
      description: 'Conceito de integração entre uma placa microcontrolada com sensores e uma interface web para acompanhar leituras e acionar dispositivos. As leituras exibidas na tela são ilustrativas.',
      highlights: [
        'Medidores de temperatura, umidade e luminosidade',
        'Lista de dispositivos com estado ligado ou desligado',
        'Gráfico contínuo de leituras dos sensores'
      ],
      tech: ['Microcontroladores', 'Sensores', 'JavaScript', 'Automação'],
      url: null
    },
    {
      id: 'plataforma-agendamentos',
      title: 'Plataforma de agendamentos',
      category: 'sistemas',
      status: 'conceito',
      image: 'assets/images/projetos/plataforma-agendamentos.svg',
      alt: 'Tela conceitual de calendário mensal com compromissos e lista de próximos horários',
      stage: 'rgba(46, 230, 166, .3)',
      summary: 'Estudo de sistema para organizar horários com calendário mensal e próximos compromissos.',
      description: 'Conceito de ferramenta digital para negócios que trabalham com horários marcados. O calendário e os compromissos são exemplos criados para demonstrar a interface.',
      highlights: [
        'Visão mensal com compromissos por categoria',
        'Lista lateral com os próximos atendimentos',
        'Ação rápida para criar um novo horário'
      ],
      tech: ['HTML5', 'CSS3', 'JavaScript', 'UX'],
      url: null
    },
    {
      id: 'galeria-3d',
      title: 'Galeria interativa 3D',
      category: 'especiais',
      status: 'conceito',
      image: 'assets/images/projetos/galeria-3d.svg',
      alt: 'Tela conceitual de galeria com esferas, anéis, cubo e cápsula em estilo 3D',
      stage: 'rgba(67, 140, 255, .4)',
      summary: 'Estudo de experiência visual com objetos 3D, materiais metálicos e filtros por categoria.',
      description: 'Conceito de vitrine interativa para apresentar objetos e materiais em 3D diretamente no navegador, explorando luz, reflexos e profundidade.',
      highlights: [
        'Coleção de formas com materiais cromados',
        'Filtros por tipo de objeto',
        'Composição com iluminação e sombras suaves'
      ],
      tech: ['WebGL', 'CSS 3D', 'JavaScript'],
      url: null
    }
  ];

  const CATEGORY_LABELS = { sites: 'Sites', sistemas: 'Sistemas', especiais: 'Projetos Especiais' };
  const STATUS_LABELS = { real: 'Projeto DevGenius', conceito: 'Conceito' };

  /* 2. Utilitários ------------------------------------------------------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReduced = () => reducedMotionQuery.matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const escapeHTML = (str) => String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;

  /* 3. Navegação --------------------------------------------------------- */
  function initNav() {
    const nav = $('[data-nav]');
    const links = $$('.nav__link');
    const indicator = $('.nav__indicator');
    const burger = $('.burger');
    const menu = $('#menu-mobile');
    const menuLinks = $$('a', menu);
    let lastY = window.scrollY;
    let ticking = false;

    // Estado da barra: fundo ao rolar e ocultação ao descer.
    const onScroll = () => {
      const y = window.scrollY;
      nav.classList.toggle('is-scrolled', y > 24);
      const goingDown = y > lastY && y > 320;
      nav.classList.toggle('is-hidden', goingDown && !menu.classList.contains('is-open') && !nav.contains(document.activeElement));
      lastY = y;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
    }, { passive: true });
    onScroll();

    // Indicador deslizante da seção ativa.
    const moveIndicator = (link) => {
      if (!link || !indicator) { indicator && indicator.classList.remove('is-visible'); return; }
      const parentRect = link.closest('.nav__menu').getBoundingClientRect();
      const r = link.getBoundingClientRect();
      indicator.style.width = `${r.width}px`;
      indicator.style.transform = `translateX(${r.left - parentRect.left}px)`;
      indicator.classList.add('is-visible');
    };

    const setActive = (id) => {
      links.forEach((l) => {
        const on = l.getAttribute('href') === `#${id}`;
        l.classList.toggle('is-active', on);
        if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
      menuLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === `#${id}`));
      moveIndicator(links.find((l) => l.classList.contains('is-active')));
    };

    const sections = $$('main section[id]');
    const visible = new Map();
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      // A seção com maior presença no centro da tela é considerada ativa.
      let best = null;
      let bestRatio = 0;
      visible.forEach((ratio, id) => { if (ratio > bestRatio) { best = id; bestRatio = ratio; } });
      if (best) setActive(best);
    }, { rootMargin: '-40% 0px -50% 0px', threshold: [0, 0.01, 0.25, 0.5, 1] });
    sections.forEach((s) => sectionObserver.observe(s));
    window.addEventListener('resize', () => moveIndicator(links.find((l) => l.classList.contains('is-active'))));

    // Menu móvel.
    const focusables = () => [burger, ...menuLinks];
    const openMenu = (open) => {
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      document.body.classList.toggle('is-locked', open);
      menuLinks.forEach((l) => { l.tabIndex = open ? 0 : -1; });
      if (open) nav.classList.remove('is-hidden');
      if (open) setTimeout(() => menuLinks[0] && menuLinks[0].focus({ preventScroll: true }), 350);
    };
    menuLinks.forEach((l) => { l.tabIndex = -1; });
    burger.addEventListener('click', () => openMenu(!menu.classList.contains('is-open')));
    menuLinks.forEach((l) => l.addEventListener('click', () => openMenu(false)));
    document.addEventListener('keydown', (e) => {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') { openMenu(false); burger.focus(); }
      if (e.key === 'Tab') {
        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) openMenu(false); });
  }

  /* 4. Animações de revelação ------------------------------------------- */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) =>
      `<span class="split-word" aria-hidden="true"><span style="--w:${i}">${escapeHTML(w)}</span></span>`
    ).join(' ');
    el.classList.add('is-split');
  }

  function initReveal() {
    const items = $$('[data-reveal], [data-split]');
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    $$('[data-split]').forEach(splitWords);

    // Atraso escalonado entre itens irmãos.
    $$('.about__story, .values, .partner-row, .channels').forEach((group) => {
      $$(':scope > [data-reveal]', group).forEach((el, i) => el.style.setProperty('--delay', `${i * 0.08}s`));
    });

    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          revealObserver.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => revealObserver.observe(el));
  }

  /* 5. Objeto 3D do hero (WebGL) ---------------------------------------- */
  const HERO_VERT = `
    attribute vec2 aPos;
    void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  // Raymarching de um anel torcido de seção arredondada, uma esfera central
  // cromada e três satélites. Iluminação por ambiente de estúdio procedural.
  const HERO_FRAG = `
    precision highp float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uMouse;
    uniform float uScroll;
    uniform float uSteps;
    uniform float uHue;
    uniform vec2 uDrag;

    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

    // Temas verdes: mantém o brilho e a intensidade da cor de cada ponto,
    // mas troca a direção da cor (azul/ciano) pelo verde da marca.
    // Partes prateadas, quase sem cor, continuam neutras.
    vec3 toGreen(vec3 c) {
      const vec3 w = vec3(0.299, 0.587, 0.114);
      const vec3 g = vec3(0.66, 0.98, 0.04);
      float l = dot(c, w);
      float m = length(c - l);
      vec3 dir = normalize(g - dot(g, w));
      m *= smoothstep(0.08, 0.3, m);
      return l + dir * m * 1.2;
    }

    float sdRing(vec3 p) {
      float a = atan(p.z, p.x);
      vec2 q = vec2(length(p.xz) - 1.0, p.y);
      q = rot(a * 1.5 + uTime * 0.35) * q;
      vec2 d = abs(q) - vec2(0.16, 0.16);
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.1;
    }

    vec3 satPos(float i) {
      float t = uTime * (0.45 + i * 0.12) + i * 2.1;
      float r = 1.32 + i * 0.1;
      return vec3(cos(t) * r, sin(t * 1.3 + i) * 0.45, sin(t) * r);
    }

    vec3 tf(vec3 p) {
      p.yz = rot(0.95 + uMouse.y * 1.05 + uScroll * 1.8 + uDrag.y) * p.yz;
      p.xz = rot(uTime * 0.22 + uMouse.x * 2.1 + uScroll * 3.6 + uDrag.x) * p.xz;
      p.xy = rot(0.32) * p.xy;
      return p;
    }

    vec2 map(vec3 p) {
      vec3 q = tf(p);
      float ring = sdRing(q);
      float core = length(q) - 0.46;
      vec2 res = vec2(ring, 1.0);
      if (core < res.x) res = vec2(core, 2.0);
      for (int i = 0; i < 3; i++) {
        float s = length(p - satPos(float(i))) - (0.09 + float(i) * 0.025);
        if (s < res.x) res = vec2(s, 3.0);
      }
      return res;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 e = vec2(1.0, -1.0) * 0.0015;
      return normalize(
        e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x +
        e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
    }

    vec3 env(vec3 r) {
      float y = r.y;
      vec3 c = mix(vec3(0.012, 0.016, 0.03), vec3(0.045, 0.075, 0.15), smoothstep(-1.0, 1.0, y));
      c += vec3(0.80, 0.88, 1.0) * smoothstep(0.55, 0.92, y) * 1.5;
      c += vec3(0.26, 0.55, 1.0) * smoothstep(0.55, 0.95, -r.x) * smoothstep(-0.5, 0.5, y + 0.2) * 2.2;
      c += vec3(0.0, 0.78, 1.0) * smoothstep(0.65, 0.98, r.x) * 1.8;
      c += vec3(0.35, 0.55, 1.0) * exp(-abs(y + 0.05) * 26.0) * 0.9;
      c += vec3(0.6, 0.8, 1.0) * smoothstep(0.85, 0.99, r.z) * 0.6;
      c += vec3(0.04, 0.1, 0.28) * smoothstep(-0.2, -1.0, y);
      return c;
    }

    float ao(vec3 p, vec3 n) {
      float occ = 0.0, sca = 1.0;
      for (int i = 1; i <= 4; i++) {
        float h = 0.03 * float(i);
        occ += (h - map(p + n * h).x) * sca;
        sca *= 0.7;
      }
      return clamp(1.0 - 2.5 * occ, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      vec3 ro = vec3(0.0, 0.0, 6.0);
      vec3 rd = normalize(vec3(uv, -1.55));

      float t = 0.0;
      vec2 h = vec2(1.0, 0.0);
      float minD = 10.0;
      for (int i = 0; i < 128; i++) {
        if (float(i) >= uSteps) break;
        h = map(ro + rd * t);
        minD = min(minD, h.x);
        if (h.x < 0.0012 || t > 8.0) break;
        t += h.x * 0.65;
      }

      vec4 col = vec4(0.0);
      if (h.x < 0.0025 && t < 8.0) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 r = reflect(rd, n);
        float fre = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 4.0);
        float occ = ao(p, n);
        vec3 refl = env(r);
        vec3 lightDir = normalize(vec3(-0.5, 0.8, 0.6));
        float spec = pow(max(dot(r, lightDir), 0.0), 60.0);
        float rim = pow(max(dot(r, normalize(vec3(1.0, 0.1, -0.2))), 0.0), 8.0);
        vec3 c;
        if (h.y < 1.5) {
          vec3 tint = vec3(0.78, 0.86, 1.0);
          c = refl * tint * mix(0.75, 1.25, fre) + spec * 1.6 + rim * vec3(0.0, 0.7, 1.0) * 0.6;
        } else if (h.y < 2.5) {
          // Só reflexo, calculado no espaço do objeto: os brilhos deslizam
          // pela superfície acompanhando a rotação do anel.
          vec3 rq = tf(r);
          vec3 tint = vec3(0.22, 0.5, 1.0);
          float specQ = pow(max(dot(rq, lightDir), 0.0), 60.0);
          c = env(rq) * tint * 1.1 + vec3(0.02, 0.06, 0.18) + specQ * 1.2 + fre * vec3(0.0, 0.75, 1.0) * 0.9;
        } else {
          c = refl * vec3(0.5, 0.85, 1.0) + vec3(0.0, 0.35, 0.6) + spec;
        }
        c *= mix(0.55, 1.0, occ);
        c = 1.0 - exp(-c * 1.35);
        col = vec4(c, 1.0);
      }

      // Halo azul ao redor do objeto.
      float glow = exp(-minD * 5.5) * 0.18;
      vec3 glowCol = mix(vec3(0.26, 0.55, 1.0), vec3(0.0, 0.78, 1.0), 0.5 + 0.5 * uv.y);
      col.rgb += glowCol * glow * (1.0 - col.a);
      col.a = max(col.a, glow * 0.9);
      if (uHue > 0.5) col.rgb = clamp(toGreen(col.rgb), 0.0, 1.0);
      gl_FragColor = vec4(col.rgb, col.a);
    }
  `;

  function initHero3D() {
    const canvas = $('[data-hero-canvas]');
    const wrap = $('[data-hero-visual]');
    if (!canvas || !wrap) return;

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) { wrap.classList.add('no-webgl'); return; }

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, HERO_VERT);
    const fs = compile(gl.FRAGMENT_SHADER, HERO_FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs) { wrap.classList.add('no-webgl'); return; }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { wrap.classList.add('no-webgl'); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const u = {
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      mouse: gl.getUniformLocation(prog, 'uMouse'),
      scroll: gl.getUniformLocation(prog, 'uScroll'),
      steps: gl.getUniformLocation(prog, 'uSteps'),
      hue: gl.getUniformLocation(prog, 'uHue'),
      drag: gl.getUniformLocation(prog, 'uDrag')
    };

    const isSmall = window.innerWidth < 700;
    let quality = isSmall ? 0.85 : 1;
    const steps = isSmall ? 90 : 120;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    // Rotação manual: giro (x) com inércia e inclinação (y) que volta ao lugar.
    const drag = { x: 0, y: 0, vx: 0, active: false, px: 0, py: 0 };
    let scroll = 0;
    let running = false;
    let inView = true;
    let rafId = 0;
    let time = 6;
    let last = performance.now();
    const frameTimes = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const draw = () => {
      resize();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform2f(u.mouse, mouse.x, mouse.y);
      gl.uniform1f(u.scroll, scroll);
      gl.uniform1f(u.steps, steps);
      gl.uniform2f(u.drag, drag.x, drag.y);
      gl.uniform1f(u.hue, currentTheme().startsWith('green') ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now) => {
      const dt = Math.min(now - last, 64);
      last = now;
      time += dt / 1000;
      mouse.x = lerp(mouse.x, mouse.tx, 0.06);
      mouse.y = lerp(mouse.y, mouse.ty, 0.06);
      if (!drag.active) {
        drag.x += drag.vx;
        drag.vx *= 0.955;
        if (Math.abs(drag.vx) < 0.0002) drag.vx = 0;
        drag.y = lerp(drag.y, 0, 0.035);
      }
      draw();

      // Qualidade adaptativa: reduz a resolução em dispositivos mais lentos.
      frameTimes.push(dt);
      if (frameTimes.length > 40) {
        const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
        frameTimes.length = 0;
        if (avg > 26 && quality > 0.5) quality = Math.max(0.5, quality - 0.15);
      }
      rafId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (running || prefersReduced()) return;
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    };
    const stop = () => { running = false; cancelAnimationFrame(rafId); };

    if (finePointer) {
      window.addEventListener('pointermove', (e) => {
        mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
        if (prefersReduced()) { mouse.x = mouse.tx; mouse.y = mouse.ty; requestAnimationFrame(draw); }
      }, { passive: true });
    }
    window.addEventListener('scroll', () => {
      scroll = clamp(window.scrollY / window.innerHeight, 0, 1.2);
      if (!running && inView) requestAnimationFrame(draw);
    }, { passive: true });
    window.addEventListener('resize', () => requestAnimationFrame(draw));
    document.addEventListener('devgenius:theme', () => requestAnimationFrame(draw));

    // Arrastar para girar (mouse, toque e caneta). Na vertical o toque continua rolando a página.
    const markDragged = () => wrap.classList.add('was-dragged');
    wrap.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      drag.active = true;
      drag.px = e.clientX;
      drag.py = e.clientY;
      drag.vx = 0;
      wrap.classList.add('is-dragging');
      try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!drag.active) return;
      const dx = e.clientX - drag.px;
      const dy = e.clientY - drag.py;
      drag.px = e.clientX;
      drag.py = e.clientY;
      drag.x += dx * 0.011;
      drag.y = clamp(drag.y + dy * 0.008, -1.1, 1.1);
      drag.vx = lerp(drag.vx, dx * 0.011, 0.5);
      if (Math.abs(dx) + Math.abs(dy) > 2) markDragged();
      if (!running) requestAnimationFrame(draw);
    });
    const endDrag = () => {
      if (!drag.active) return;
      drag.active = false;
      wrap.classList.remove('is-dragging');
      if (prefersReduced()) drag.vx = 0;
    };
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);
    wrap.addEventListener('lostpointercapture', endDrag);
    wrap.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
      if (!step) return;
      e.preventDefault();
      markDragged();
      if (running) drag.vx += step[0];
      else drag.x += step[0] * 4;
      drag.y = clamp(drag.y + step[1], -1.1, 1.1);
      if (!running) requestAnimationFrame(draw);
    });

    const heroObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView && !document.hidden) start(); else stop();
    });
    heroObserver.observe(wrap);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (inView) start(); });
    reducedMotionQuery.addEventListener('change', () => { if (prefersReduced()) { stop(); draw(); } else if (inView) start(); });

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); wrap.classList.add('no-webgl'); });

    draw();
    start();
  }

  /* 7. Visual de evolução (Sobre) --------------------------------------- */
  const STEP_TEXT = [
    'Ideia: tudo começa entendendo o objetivo, o público e o que precisa ser resolvido.',
    'Design: a ideia ganha forma, com estrutura, identidade visual e a experiência de quem vai usar.',
    'Código: desenvolvemos com tecnologia atual, foco em desempenho e base para crescer.',
    'Experiência: o resultado é um produto no ar, que representa a marca e conecta pessoas.'
  ];
  const STEP_HINT = 'Toque em uma etapa para destacar a camada.';

  function initEvolution() {
    const fig = $('[data-evolution]');
    if (!fig) return;
    const scene = $('[data-tilt-scene]', fig);

    // Etapas: destaca a camada escolhida; tocar de novo volta à pilha.
    const stepBtns = $$('[data-step]', fig);
    const desc = $('[data-step-desc]', fig);
    const focusStep = (i) => {
      const same = scene.getAttribute('data-focus') === String(i);
      if (same || i < 0) scene.removeAttribute('data-focus');
      else scene.setAttribute('data-focus', String(i));
      const active = same || i < 0 ? -1 : i;
      stepBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === active)));
      if (desc) desc.textContent = active < 0 ? STEP_HINT : STEP_TEXT[active];
    };
    stepBtns.forEach((b) => b.addEventListener('click', () => focusStep(Number(b.dataset.step))));
    // Tocar numa camada também avança para a próxima etapa.
    scene.addEventListener('click', () => {
      const cur = scene.hasAttribute('data-focus') ? Number(scene.getAttribute('data-focus')) : -1;
      focusStep(cur >= 3 ? -1 : cur + 1);
    });
    let ticking = false;

    // As camadas se afastam conforme a seção avança na tela.
    const update = () => {
      ticking = false;
      const r = scene.getBoundingClientRect();
      const progress = clamp(1 - (r.top + r.height * 0.5) / window.innerHeight, 0, 1);
      scene.style.setProperty('--explode', prefersReduced() ? '1' : (0.35 + progress * 1.1).toFixed(3));
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();

    if (finePointer) {
      scene.addEventListener('pointermove', (e) => {
        if (prefersReduced()) return;
        const r = scene.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        scene.style.setProperty('--ry', `${x * 66}deg`);
        scene.style.setProperty('--rx', `${y * -42}deg`);
      });
      scene.addEventListener('pointerleave', () => {
        scene.style.setProperty('--rx', '0deg');
        scene.style.setProperty('--ry', '0deg');
      });
    }
  }

  /* 8. Portfólio --------------------------------------------------------- */
  function projectCard(p, index) {
    const label = `Ver detalhes: ${escapeHTML(p.title)} (${escapeHTML(STATUS_LABELS[p.status])})`;
    const tag = `<span class="${p.status === 'real' ? 'tag tag--real' : 'tag'}">${escapeHTML(STATUS_LABELS[p.status])}</span>`;
    const img = `<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.alt)}" width="1440" height="900" loading="lazy" decoding="async">`;
    // O projeto real ganha destaque: tela em notebook e ficha técnica.
    if (p.status === 'real') {
      return `
      <li class="project project--featured" style="animation-delay:${index * 70}ms">
        <button class="project__card" type="button" data-project="${escapeHTML(p.id)}" aria-label="${label}">
          <span class="project__stage">
            <span class="device">
              <span class="device__screen">${img}<span class="device__glare" aria-hidden="true"></span><span class="device__lid" aria-hidden="true"></span></span>
              <span class="device__base" aria-hidden="true"><span class="device__deck"><span class="device__keys"></span><span class="device__lip"></span></span></span>
            </span>
          </span>
          <span class="project__body">
            <span class="project__meta">${tag}<span>${escapeHTML(CATEGORY_LABELS[p.category])}</span></span>
            <span class="project__title">${escapeHTML(p.title)}</span>
            <span class="project__summary">${escapeHTML(p.summary)}</span>
            <span class="spec">
              <span class="spec__row"><span>Categoria</span><span>${escapeHTML(CATEGORY_LABELS[p.category])}</span></span>
              <span class="spec__row"><span>Tecnologias</span><span>${p.tech.map(escapeHTML).join(' · ')}</span></span>
            </span>
            <span class="project__more">Ver detalhes ${icon('i-arrow')}</span>
          </span>
        </button>
      </li>`;
    }
    // Conceitos em pares desencontrados (7 + 5 colunas, alternando), como numa página editorial.
    const pair = Math.floor(index / 2);
    const first = index % 2 === 0;
    const wide = first === (pair % 2 === 0);
    const cls = `project ${wide ? 'project--wide' : 'project--narrow'}${first ? '' : ' project--offset'}`;
    return `
      <li class="${cls}" style="animation-delay:${index * 70}ms">
        <button class="project__card" type="button" data-project="${escapeHTML(p.id)}" aria-label="${label}">
          <span class="project__frame">${img}</span>
          <span class="project__caption">
            <span class="project__index" aria-hidden="true">${String(PROJECTS.indexOf(p) + 1).padStart(2, '0')}</span>
            <span class="project__info">
              <span class="project__title">${escapeHTML(p.title)}</span>
              <span class="project__summary">${escapeHTML(p.summary)}</span>
              <span class="project__meta">${tag}<span>${escapeHTML(CATEGORY_LABELS[p.category])}</span></span>
              <span class="project__tech">${p.tech.map(escapeHTML).join(' · ')}</span>
            </span>
            <span class="project__go" aria-hidden="true">${icon('i-arrow-up-right')}</span>
          </span>
        </button>
      </li>`;
  }

  function initProjects() {
    const grid = $('[data-project-grid]');
    const count = $('[data-project-count]');
    const filters = $$('[data-filter]');
    const dialog = $('[data-project-dialog]');
    if (!grid) return;
    let lastTrigger = null;

    const render = (filter) => {
      const list = filter === 'todos' ? PROJECTS : PROJECTS.filter((p) => p.category === filter);
      let n = 0;
      grid.innerHTML = list.map((p) => projectCard(p, p.status === 'real' ? 0 : n++)).join('');
      count.textContent = `${list.length} ${list.length === 1 ? 'projeto' : 'projetos'}`;
    };

    filters.forEach((btn) => btn.addEventListener('click', () => {
      filters.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      render(btn.dataset.filter);
    }));

    // Apresentação expandida.
    const openProject = (id, trigger) => {
      const p = PROJECTS.find((x) => x.id === id);
      if (!p || !dialog) return;
      lastTrigger = trigger || null;
      const img = $('[data-dialog-img]', dialog);
      img.src = p.image;
      img.alt = p.alt;
      const status = $('[data-dialog-status]', dialog);
      status.textContent = STATUS_LABELS[p.status];
      status.className = p.status === 'real' ? 'tag tag--real' : 'tag';
      $('[data-dialog-cat]', dialog).textContent = CATEGORY_LABELS[p.category];
      $('[data-dialog-title]', dialog).textContent = p.title;
      $('[data-dialog-desc]', dialog).textContent = p.description;
      $('[data-dialog-highlights]', dialog).innerHTML = p.highlights.map((h) => `<li><span>${escapeHTML(h)}</span></li>`).join('');
      $('[data-dialog-tech]', dialog).innerHTML = p.tech.map((t) => `<li>${escapeHTML(t)}</li>`).join('');
      const actions = $('[data-dialog-actions]', dialog);
      if (p.url) {
        actions.innerHTML = `<a class="btn btn--primary" href="${escapeHTML(p.url)}" target="_blank" rel="noopener noreferrer"><span>Visitar projeto publicado</span>${icon('i-arrow-up-right')}</a>`;
      } else if (p.status === 'conceito') {
        actions.innerHTML = `<p class="note">${icon('i-alert')}<span>Projeto conceitual criado para demonstração. Não há versão publicada.</span></p>`;
      } else {
        actions.innerHTML = `<a class="link-arrow" href="#inicio" data-dialog-close><span>Ver este site desde o início</span>${icon('i-arrow-up-right')}</a>`;
      }
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
      document.body.classList.add('is-locked');
      $('[data-dialog-close]', dialog).focus();
    };

    const closeDialog = () => {
      if (dialog.open) dialog.close();
    };

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-project]');
      if (card) openProject(card.dataset.project, card);
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog || e.target.closest('[data-dialog-close]')) closeDialog();
    });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('is-locked');
      if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
    });

    render('todos');
  }

  /* Notebook do projeto em destaque: abre e acende conforme a rolagem. */
  // Notebook do projeto em destaque: abre quando aparece na tela e fecha quando sai.
  // O botão "Ver abertura" fecha o notebook de novo (evento devgenius:replay).
  const NB_MS = 2800;        // abrir
  const NB_CLOSE_MS = 1700;  // fechar
  function initNotebook() {
    const smooth = (x) => x * x * (3 - 2 * x);
    const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    let stage = null;
    let q = 0;        // progresso da animação: 0 fechado, 1 aberto
    let target = 0;
    let last = 0;
    let raf = 0;
    let io = null;

    const paint = () => {
      if (!stage) return;
      const t = q;
      const open = inOut(clamp((t - 0.04) / 0.66, 0, 1));
      // De 2° (fechado sobre o teclado) a 105°: a tampa gira pela dobradiça.
      stage.style.setProperty('--lid', (-88 + 103 * open).toFixed(2) + 'deg');
      stage.style.setProperty('--cam', (1 - smooth(clamp((t - 0.08) / 0.8, 0, 1))).toFixed(4));
      stage.style.setProperty('--lit', smooth(clamp((t - 0.56) / 0.44, 0, 1)).toFixed(4));
      stage.classList.toggle('is-open', q === 1);
    };
    const frame = (now) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const step = dt / (target > q ? NB_MS : NB_CLOSE_MS);
      q = target > q ? Math.min(target, q + step) : Math.max(target, q - step);
      paint();
      if (q !== target) raf = requestAnimationFrame(frame);
      else { raf = 0; if (stage) stage.classList.remove('is-opening'); }
    };
    const go = (to) => {
      target = to;
      if (prefersReduced()) { q = to; paint(); return; }
      if (q === target || raf) return;
      if (stage) stage.classList.add('is-opening');
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const watch = () => {
      const s = $('.project--featured .project__stage');
      if (!s || s === stage) return;
      stage = s;
      paint();
      if (!('IntersectionObserver' in window)) { q = 1; target = 1; paint(); return; }
      if (io) io.disconnect();
      // Abre com metade do palco visível; fecha quando quase todo saiu da tela.
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.intersectionRatio >= 0.5) go(1);
          else if (e.intersectionRatio < 0.12) go(0);
        });
      }, { threshold: [0, 0.12, 0.5] });
      io.observe(stage);
    };
    // "Ver abertura": volta fechado, pronto para abrir de novo.
    document.addEventListener('devgenius:replay', () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; q = 0; target = 0;
      if (stage) stage.classList.remove('is-opening');
      paint();
    });
    // A grade é redesenhada pelos filtros: o novo notebook continua do mesmo ponto.
    const grid = $('[data-project-grid]');
    if (grid && 'MutationObserver' in window) new MutationObserver(watch).observe(grid, { childList: true });
    watch();
  }

  /* 9. Soluções: lista com pré-visualização fixa ------------------------ */
  function initSolutions() {
    const list = $('[data-service-list]');
    const preview = $('[data-service-preview]');
    if (!list || !preview) return;
    const items = $$('[data-service]', list);
    const imgs = $$('.service-preview__frame img', preview);
    const caption = $('[data-service-caption]', preview);
    let current = 0;
    const activate = (i) => {
      if (i < 0 || i === current) return;
      current = i;
      items.forEach((el, k) => el.classList.toggle('is-active', k === i));
      imgs.forEach((el, k) => el.classList.toggle('is-active', k === i));
      if (caption) caption.textContent = $('.service__name', items[i]).lastChild.textContent.trim();
    };
    items.forEach((el, i) => {
      el.addEventListener('pointerenter', () => activate(i));
      el.addEventListener('focusin', () => activate(i));
    });
    // Ao rolar, o item que cruza o centro da tela vira o ativo.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) activate(items.indexOf(e.target)); });
      }, { rootMargin: '-45% 0px -50% 0px' });
      items.forEach((el) => io.observe(el));
    }
  }

  /* 10b. Landing pages: partes da página e marcadores na tela ----------- */
  function initLanding() {
    const root = $('[data-lp]');
    if (!root) return;
    const parts = $$('[data-lp-part]', root);
    const pins = $$('[data-lp-pin]', root);
    const view = $('.lp__viewport', root);
    const activate = (i) => {
      parts.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', String(k === i)); });
      pins.forEach((b, k) => b.classList.toggle('is-active', k === i));
      if (view) view.dataset.active = String(i);
    };
    parts.forEach((b, i) => {
      b.addEventListener('click', () => activate(i));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') activate(i); });
    });
    pins.forEach((b, i) => b.addEventListener('click', () => { activate(i); parts[i].focus({ preventScroll: true }); }));
    activate(0);
  }

  /* 11. Formulário e cópia de telefone ---------------------------------- */
  function initContactForm() {
    const form = $('[data-contact-form]');
    if (!form) return;
    const status = $('[data-form-status]', form);
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const rules = {
      nome: (v) => (v.length < 2 ? 'Informe seu nome (mínimo de 2 caracteres).' : ''),
      email: (v) => (!v ? 'Informe seu e-mail.' : !emailRe.test(v) ? 'Informe um e-mail válido, como nome@empresa.com.' : ''),
      assunto: (v) => (v.length < 3 ? 'Informe o assunto (mínimo de 3 caracteres).' : ''),
      mensagem: (v) => (v.length < 10 ? 'Escreva sua mensagem (mínimo de 10 caracteres).' : '')
    };

    const validateField = (input) => {
      const rule = rules[input.name];
      if (!rule) return true;
      const msg = rule(input.value.trim());
      const field = input.closest('.field');
      const err = $('.field__error', field);
      field.classList.toggle('is-invalid', Boolean(msg));
      field.classList.toggle('is-valid', !msg);
      input.setAttribute('aria-invalid', String(Boolean(msg)));
      err.textContent = msg;
      return !msg;
    };

    const showStatus = (type, html) => {
      const icons = { info: 'i-chat', error: 'i-alert' };
      status.className = `form__status form__status--${type}`;
      status.innerHTML = `${icon(icons[type])}<span>${html}</span>`;
      status.hidden = false;
    };

    const inputs = $$('input, textarea', form);
    inputs.forEach((input) => {
      input.addEventListener('blur', () => { if (input.value.trim()) validateField(input); });
      input.addEventListener('input', () => { if (input.closest('.field').classList.contains('is-invalid')) validateField(input); });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      status.hidden = true;
      const results = inputs.map(validateField);
      if (results.includes(false)) {
        const firstInvalid = inputs[results.indexOf(false)];
        firstInvalid.focus();
        showStatus('error', 'Revise os campos destacados antes de enviar.');
        return;
      }

      const data = Object.fromEntries(new FormData(form).entries());
      const text = [
        `Olá, DevGenius! Meu nome é ${data.nome.trim()}.`,
        `E-mail: ${data.email.trim()}`,
        `Assunto: ${data.assunto.trim()}`,
        '',
        data.mensagem.trim()
      ].join('\n');
      const url = `https://wa.me/${CONTACT_CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;

      // Tenta abrir a conversa; o botão abaixo serve de alternativa caso o navegador bloqueie.
      const opener = document.createElement('a');
      opener.href = url;
      opener.target = '_blank';
      opener.rel = 'noopener noreferrer';
      document.body.appendChild(opener);
      opener.click();
      opener.remove();

      showStatus('info',
        '<span>Sua mensagem está pronta no WhatsApp. Confira os dados e toque em <strong>enviar</strong> na conversa para concluir. ' +
        'Se o WhatsApp não abriu, use o botão abaixo.</span>' +
        `<a class="btn btn--small btn--primary form__status__link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">` +
        `${icon('i-chat')}<span>Abrir conversa no WhatsApp</span></a>`);
    });
  }

  function initCopy() {
    $$('[data-copy]').forEach((btn) => {
      const label = $('[data-copy-label]', btn);
      let timer = 0;
      btn.addEventListener('click', async () => {
        let ok = false;
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          ok = true;
        } catch (err) {
          ok = false;
        }
        label.textContent = ok ? 'Copiado' : 'Copie manualmente';
        btn.classList.toggle('is-done', ok);
        clearTimeout(timer);
        timer = setTimeout(() => { label.textContent = 'Copiar'; btn.classList.remove('is-done'); }, 2400);
      });
    });
  }

  /* 12. Inicialização ----------------------------------------------------- */
  /* 12. Cores do site (temas) ------------------------------------------- */
  const THEMES = ['blue-light', 'blue-dark', 'green-dark', 'green-light'];
  const THEME_COLOR = { 'blue-light': '#FFFFFF', 'blue-dark': '#07090E', 'green-dark': '#001B16', 'green-light': '#FFFFFF' };

  function currentTheme() {
    const t = document.documentElement.getAttribute('data-theme');
    return THEMES.includes(t) ? t : 'green-dark';
  }

  function applyTheme(theme, animate) {
    const root = document.documentElement;
    if (animate && !prefersReduced()) {
      root.classList.add('is-theming');
      clearTimeout(applyTheme.timer);
      applyTheme.timer = setTimeout(() => root.classList.remove('is-theming'), 600);
    }
    root.setAttribute('data-theme', theme);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
    $$('.theme-opt').forEach((opt) => {
      const input = $('input', opt);
      input.checked = input.value === theme;
      opt.classList.toggle('is-checked', input.checked);
    });
    document.dispatchEvent(new CustomEvent('devgenius:theme', { detail: theme }));
  }

  function initTheme() {
    applyTheme(currentTheme(), false);
    $$('[data-themes] input[name="tema"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked || !THEMES.includes(input.value)) return;
        applyTheme(input.value, true);
        try { localStorage.setItem('devgenius-tema', input.value); } catch (e) { /* armazenamento indisponível */ }
      });
    });
  }

  /* 13. Tela de carregamento (4 s) ------------------------------------- */
  const LOADER_MS = 4000;

  let loaderBusy = false;

  function runLoader(done) {
    const loader = $('[data-loader]');
    if (!loader) { done(); return; }
    const bar = $('[data-loader-bar]', loader);
    const count = $('[data-loader-count]', loader);
    loaderBusy = true;
    document.body.classList.add('is-locked');
    if (bar) bar.style.setProperty('--p', '0');
    if (count) count.textContent = '0';
    const start = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      loaderBusy = false;
      if (bar) bar.style.setProperty('--p', '1');
      if (count) count.textContent = '100';
      loader.classList.add('is-done');
      loader.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-locked');
      done();
    };
    const tick = (now) => {
      const t = clamp((now - start) / LOADER_MS, 0, 1);
      // Acelera no início e desacelera no fim (curva suave).
      const eased = t * t * (3 - 2 * t);
      if (bar) bar.style.setProperty('--p', eased.toFixed(4));
      if (count) count.textContent = String(Math.round(eased * 100));
      if (t < 1) requestAnimationFrame(tick); else finish();
    };
    requestAnimationFrame(tick);
    // Garante o fim mesmo com a aba em segundo plano (rAF pausado).
    setTimeout(finish, LOADER_MS + 400);
  }

  // Botão do rodapé: mostra a abertura de novo e volta ao hero.
  function replayLoader() {
    const loader = $('[data-loader]');
    const btn = $('[data-replay-loader]');
    if (!loader || loaderBusy) return;
    const root = document.documentElement;
    if (btn) btn.setAttribute('aria-disabled', 'true');

    // Reinicia a trava de segurança do CSS (animação que esconde a tela).
    loader.style.animation = 'none';
    void loader.offsetWidth;
    loader.style.animation = '';

    // Cortina desce de cima e cobre a página.
    loader.classList.add('is-entering');
    loader.classList.remove('is-done');
    loader.removeAttribute('aria-hidden');
    void loader.offsetWidth;
    loader.classList.remove('is-entering');

    // Com a página coberta, volta ao topo e prepara a entrada do hero.
    setTimeout(() => {
      root.classList.remove('is-ready');
      document.dispatchEvent(new CustomEvent('devgenius:replay'));
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, prefersReduced() ? 0 : 900);

    runLoader(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
      if (btn) btn.removeAttribute('aria-disabled');
      const title = $('.hero__title');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus({ preventScroll: true });
      }
    });
  }

  function initReplay() {
    const btn = $('[data-replay-loader]');
    if (btn) btn.addEventListener('click', replayLoader);
  }

  function init() {
    document.documentElement.classList.add('js');
    const year = $('[data-year]');
    if (year) year.textContent = String(new Date().getFullYear());

    const steps = [initTheme, initReplay, initNav, initReveal, initHero3D, initEvolution, initSolutions, initLanding, initProjects, initNotebook,
      initContactForm, initCopy];
    steps.forEach((fn) => {
      try { fn(); } catch (err) { /* Um módulo com falha não interrompe os demais. */ }
    });

    // Entrada do hero só depois da tela de carregamento.
    runLoader(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-ready')));
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
