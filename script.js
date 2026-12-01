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
   9. Parceiros (logotipos oficiais)
  10. Globo do contato
  11. Formulário e cópia de telefone
  12. Inicialização
   ========================================================================== */
{
  'use strict';

  /* 1. Configuração ------------------------------------------------------ */

  /**
   * Formulário de contato.
   * Para ativar o envio real, informe aqui a URL de um serviço que receba
   * POST em JSON (por exemplo, um endpoint do Formspree ou um backend próprio).
   * Enquanto estiver vazio, o formulário valida os dados mas NÃO envia nada
   * e informa claramente ao visitante que o envio precisa ser configurado.
   */
  const CONTACT_CONFIG = {
    endpoint: ''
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
      stage: 'rgba(123, 92, 255, .4)',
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
    $$('.services, .pillars, .partner-grid, .contact__channels, .about__story').forEach((group) => {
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

    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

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
      p.yz = rot(0.95 + uMouse.y * 0.35 + uScroll * 0.6) * p.yz;
      p.xz = rot(uTime * 0.22 + uMouse.x * 0.7 + uScroll * 1.2) * p.xz;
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
          vec3 tint = vec3(0.22, 0.5, 1.0);
          c = refl * tint * 1.1 + vec3(0.02, 0.06, 0.18) + spec * 1.2 + fre * vec3(0.0, 0.75, 1.0) * 0.9;
        } else {
          c = refl * vec3(0.5, 0.85, 1.0) + vec3(0.0, 0.35, 0.6) + spec;
        }
        c *= mix(0.55, 1.0, occ);
        c = 1.0 - exp(-c * 1.35);
        col = vec4(c, 1.0);
      }

      // Halo azul ao redor do objeto.
      float glow = exp(-minD * 5.5) * 0.35;
      vec3 glowCol = mix(vec3(0.26, 0.55, 1.0), vec3(0.0, 0.78, 1.0), 0.5 + 0.5 * uv.y);
      col.rgb += glowCol * glow * (1.0 - col.a);
      col.a = max(col.a, glow * 0.9);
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
      steps: gl.getUniformLocation(prog, 'uSteps')
    };

    const isSmall = window.innerWidth < 700;
    let quality = isSmall ? 0.85 : 1;
    const steps = isSmall ? 90 : 120;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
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
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now) => {
      const dt = Math.min(now - last, 64);
      last = now;
      time += dt / 1000;
      mouse.x = lerp(mouse.x, mouse.tx, 0.06);
      mouse.y = lerp(mouse.y, mouse.ty, 0.06);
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

  /* 6. Interações 3D ----------------------------------------------------- */
  function initTilt() { initTiltIn(document); }

  function initHeroParallax() {
    if (!finePointer) return;
    const cards = $$('.float-card');
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => {
      if (prefersReduced()) return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      cards.forEach((c) => {
        const d = parseFloat(c.dataset.depth || 1);
        c.style.setProperty('--px', `${x * -28 * d}px`);
        c.style.setProperty('--py', `${y * -22 * d}px`);
      });
    });
  }

  function initMagnetic() {
    if (!finePointer) return;
    $$('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        if (prefersReduced()) return;
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.18}px`);
        btn.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.25}px`);
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.setProperty('--mx', '0px');
        btn.style.setProperty('--my', '0px');
      });
    });
  }

  /* 7. Visual de evolução (Sobre) --------------------------------------- */
  function initEvolution() {
    const fig = $('[data-evolution]');
    if (!fig) return;
    const scene = $('[data-tilt-scene]', fig);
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
        scene.style.setProperty('--ry', `${x * 22}deg`);
        scene.style.setProperty('--rx', `${y * -14}deg`);
      });
      scene.addEventListener('pointerleave', () => {
        scene.style.setProperty('--rx', '0deg');
        scene.style.setProperty('--ry', '0deg');
      });
    }
  }

  /* 8. Portfólio --------------------------------------------------------- */
  function projectCard(p, index, total) {
    // Alterna cartões largos e estreitos para um ritmo editorial.
    const row = Math.floor(index / 2);
    const first = index % 2 === 0;
    let size = '';
    if (total > 1 && !(total % 2 === 1 && index === total - 1)) {
      size = (row % 2 === 0) === first ? 'project--wide' : 'project--narrow';
    }
    const statusClass = p.status === 'real' ? 'badge badge--real' : 'badge';
    return `
      <li class="project ${size}" style="animation-delay:${index * 70}ms">
        <button class="project__card" type="button" data-tilt data-project="${escapeHTML(p.id)}"
          aria-label="Ver detalhes: ${escapeHTML(p.title)} (${escapeHTML(STATUS_LABELS[p.status])})">
          <span class="project__stage" style="--stage:${escapeHTML(p.stage)}">
            <span class="device">
              <span class="device__screen">
                <img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.alt)}" width="1440" height="900" loading="lazy" decoding="async">
              </span>
              <span class="device__base" aria-hidden="true"></span>
            </span>
          </span>
          <span class="project__body">
            <span class="project__meta">
              <span class="${statusClass}">${escapeHTML(STATUS_LABELS[p.status])}</span>
              <span>${escapeHTML(CATEGORY_LABELS[p.category])}</span>
            </span>
            <span class="project__title">${escapeHTML(p.title)}</span>
            <span class="project__summary">${escapeHTML(p.summary)}</span>
            <span class="project__foot">
              <span class="chips">${p.tech.slice(0, 3).map((t) => `<span class="chip">${escapeHTML(t)}</span>`).join('')}</span>
              <span class="project__more">Ver detalhes ${icon('i-arrow')}</span>
            </span>
          </span>
          <span class="service__glare" aria-hidden="true"></span>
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
      grid.innerHTML = list.map((p, i) => projectCard(p, i, list.length)).join('');
      count.textContent = `${list.length} ${list.length === 1 ? 'projeto' : 'projetos'}`;
      initTiltIn(grid);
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
      $('.project-dialog__media', dialog).style.setProperty('--stage', p.stage);
      const status = $('[data-dialog-status]', dialog);
      status.textContent = STATUS_LABELS[p.status];
      status.className = p.status === 'real' ? 'badge badge--real' : 'badge';
      $('[data-dialog-cat]', dialog).textContent = CATEGORY_LABELS[p.category];
      $('[data-dialog-title]', dialog).textContent = p.title;
      $('[data-dialog-desc]', dialog).textContent = p.description;
      $('[data-dialog-highlights]', dialog).innerHTML = p.highlights.map((h) => `<li>${icon('i-check')}<span>${escapeHTML(h)}</span></li>`).join('');
      $('[data-dialog-tech]', dialog).innerHTML = p.tech.map((t) => `<li>${escapeHTML(t)}</li>`).join('');
      const actions = $('[data-dialog-actions]', dialog);
      if (p.url) {
        actions.innerHTML = `<a class="btn btn--primary" href="${escapeHTML(p.url)}" target="_blank" rel="noopener noreferrer"><span>Visitar projeto publicado</span>${icon('i-arrow-up-right')}</a>`;
      } else if (p.status === 'conceito') {
        actions.innerHTML = `<p class="note">${icon('i-alert')}<span>Projeto conceitual criado para demonstração. Não há versão publicada.</span></p>`;
      } else {
        actions.innerHTML = `<a class="btn btn--ghost" href="#inicio" data-dialog-close><span>Ver este site desde o início</span>${icon('i-arrow')}</a>`;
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

  // Aplica o efeito de inclinação a cartões criados dinamicamente.
  function initTiltIn(root) {
    if (!finePointer) return;
    $$('[data-tilt]', root).forEach((el) => {
      if (el.dataset.tiltReady) return;
      el.dataset.tiltReady = '1';
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--gx', `${px * 100}%`);
        el.style.setProperty('--gy', `${py * 100}%`);
        if (prefersReduced()) return;
        const max = el.classList.contains('partner') ? 8 : 6;
        el.style.setProperty('--ry', `${(px - 0.5) * max * 2}deg`);
        el.style.setProperty('--rx', `${(0.5 - py) * max * 2}deg`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* 9. Parceiros ---------------------------------------------------------- */
  function initPartners() {
    // Exibe o logotipo oficial quando o caminho é informado em data-logo.
    $$('.partner__stage').forEach((stage) => {
      const src = stage.dataset.logo;
      if (!src) return;
      const img = new Image();
      img.alt = `Logotipo oficial da ${stage.dataset.name}`;
      img.decoding = 'async';
      img.loading = 'lazy';
      img.onload = () => {
        stage.innerHTML = '';
        stage.appendChild(img);
      };
      img.src = src;
    });
  }

  /* 10. Globo do contato -------------------------------------------------- */
  function initGlobe() {
    const canvas = $('[data-globe]');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const N = 520;
    const points = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * i;
      points.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }
    // Pares de pontos ligados por arcos (conexões).
    const seed = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const arcs = [];
    while (arcs.length < 8) {
      const a = Math.floor(seed() * N);
      const b = Math.floor(seed() * N);
      const d = dot(points[a], points[b]);
      if (d > 0.35 && d < 0.85) arcs.push([a, b, seed()]);
    }

    let angle = 0.6;
    let running = false;
    let raf = 0;
    let size = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = rect.width;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };

    const project = (p) => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const tilt = 0.35;
      let x = p[0] * cos - p[2] * sin;
      let z = p[0] * sin + p[2] * cos;
      let y = p[1] * Math.cos(tilt) - z * Math.sin(tilt);
      z = p[1] * Math.sin(tilt) + z * Math.cos(tilt);
      return [x, y, z];
    };

    const draw = (t) => {
      const w = canvas.width;
      const h = canvas.height;
      const R = Math.min(w, h) * 0.4;
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.25);
      g.addColorStop(0, 'rgba(67,140,255,0.16)');
      g.addColorStop(1, 'rgba(67,140,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (const p of points) {
        const [x, y, z] = project(p);
        const depth = (z + 1) / 2;
        const a = 0.12 + depth * 0.75;
        ctx.fillStyle = depth > 0.55 ? `rgba(0,200,255,${a})` : `rgba(140,170,230,${a * 0.6})`;
        const s = (0.7 + depth * 1.3) * dpr;
        ctx.fillRect(cx + x * R - s / 2, cy - y * R - s / 2, s, s);
      }

      ctx.lineWidth = 1.4 * dpr;
      arcs.forEach(([ia, ib, off]) => {
        const a = project(points[ia]);
        const b = project(points[ib]);
        if (a[2] < -0.1 && b[2] < -0.1) return;
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        const mz = (a[2] + b[2]) / 2;
        const len = Math.hypot(mx, my, mz) || 1;
        const lift = 1.18;
        const ax = cx + a[0] * R, ay = cy - a[1] * R;
        const bx = cx + b[0] * R, by = cy - b[1] * R;
        const qx = cx + (mx / len) * R * lift, qy = cy - (my / len) * R * lift;
        const grad = ctx.createLinearGradient(ax, ay, bx, by);
        grad.addColorStop(0, 'rgba(67,140,255,0.0)');
        grad.addColorStop(0.5, 'rgba(0,200,255,0.75)');
        grad.addColorStop(1, 'rgba(67,140,255,0.0)');
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(qx, qy, bx, by);
        ctx.stroke();
        // Pulso percorrendo o arco.
        const k = ((t / 2600) + off) % 1;
        const px = (1 - k) * (1 - k) * ax + 2 * (1 - k) * k * qx + k * k * bx;
        const py = (1 - k) * (1 - k) * ay + 2 * (1 - k) * k * qy + k * k * by;
        ctx.fillStyle = '#E6F8FF';
        ctx.beginPath();
        ctx.arc(px, py, 2.4 * dpr, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = (t) => {
      angle += 0.0025;
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!running && !prefersReduced()) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize();
    draw(0);
    window.addEventListener('resize', () => { resize(); draw(performance.now()); });
    const globeObserver = new IntersectionObserver(([e]) => { if (e.isIntersecting) start(); else stop(); });
    globeObserver.observe(canvas);
  }

  /* 11. Formulário e cópia de telefone ---------------------------------- */
  function initContactForm() {
    const form = $('[data-contact-form]');
    if (!form) return;
    const status = $('[data-form-status]', form);
    const submit = $('[data-submit]', form);
    const submitLabel = $('[data-submit-label]', form);
    const configNote = $('[data-form-config]', form);
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (CONTACT_CONFIG.endpoint) configNote.hidden = true;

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
      const icons = { success: 'i-check', error: 'i-alert', warning: 'i-alert' };
      status.className = `form__status form__status--${type}`;
      status.innerHTML = `${icon(icons[type])}<span>${html}</span>`;
      status.hidden = false;
    };

    const inputs = $$('input, textarea', form);
    inputs.forEach((input) => {
      input.addEventListener('blur', () => { if (input.value.trim()) validateField(input); });
      input.addEventListener('input', () => { if (input.closest('.field').classList.contains('is-invalid')) validateField(input); });
    });

    form.addEventListener('submit', async (e) => {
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

      if (!CONTACT_CONFIG.endpoint) {
        showStatus('warning',
          'Sua mensagem <strong>não foi enviada</strong>: o envio online deste formulário ainda não está configurado. ' +
          'Fale com a DevGenius pelo Instagram <a href="https://www.instagram.com/devgenius_tech/" target="_blank" rel="noopener noreferrer">@devgenius_tech</a> ' +
          'ou pelo telefone 34 99500781.');
        return;
      }

      submit.setAttribute('aria-busy', 'true');
      submitLabel.textContent = 'Enviando...';
      try {
        const res = await fetch(CONTACT_CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showStatus('success', 'Mensagem enviada com sucesso! A DevGenius responderá em breve.');
        form.reset();
        $$('.field', form).forEach((f) => f.classList.remove('is-valid', 'is-invalid'));
      } catch (err) {
        showStatus('error', 'Não foi possível enviar sua mensagem agora. Tente novamente em instantes ou fale conosco pelo Instagram @devgenius_tech.');
      } finally {
        submit.removeAttribute('aria-busy');
        submitLabel.textContent = 'Enviar mensagem';
      }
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
  function init() {
    document.documentElement.classList.add('js');
    const year = $('[data-year]');
    if (year) year.textContent = String(new Date().getFullYear());

    const steps = [initNav, initReveal, initHero3D, initTilt, initHeroParallax, initMagnetic,
      initEvolution, initProjects, initPartners, initGlobe, initContactForm, initCopy];
    steps.forEach((fn) => {
      try { fn(); } catch (err) { /* Um módulo com falha não interrompe os demais. */ }
    });

    // Entrada cinematográfica do hero.
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-ready')));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
