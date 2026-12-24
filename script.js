/* ==========================================================================
   DevGenius — scripts do site (JavaScript puro, sem dependências)

   Sumário
   1. Configuração (projetos e formulário) ← edite aqui para atualizar o site
   2. Utilitários
   3. Navegação
   4. Animações de revelação
   5. Objeto 3D do hero e dos serviços: scene3d.js (Three.js)
   6. Processo (linha animada pela rolagem)
   7. Visual de evolução (Sobre)
   8. Portfólio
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
    whatsapp: '553499500781',
    /*
     * formEndpoint (opcional): endereço de um serviço de formulário, como o
     * Formspree (https://formspree.io, plano grátis). Ex.: 'https://formspree.io/f/abcdwxyz'.
     * Preenchido: a mensagem chega no e-mail da DevGenius e o WhatsApp vira opção.
     * Vazio: o formulário abre o WhatsApp com a mensagem pronta (como antes).
     */
    formEndpoint: ''
  };

  /**
   * Estatísticas de visitas, sem cookies (não precisa de aviso de cookies).
   * Preencha UM dos dois para ligar; vazio = nada é carregado.
   *  - umamiWebsiteId: id do site no Umami Cloud (https://umami.is, plano grátis).
   *  - plausibleDomain: domínio cadastrado no Plausible (https://plausible.io, pago).
   * Eventos enviados: whatsapp (cliques em links do WhatsApp), contato (botões
   * que levam ao formulário), formulario (envio), projeto (detalhe aberto),
   * abertura-pulada, idioma.
   */
  const ANALYTICS_CONFIG = {
    umamiWebsiteId: '',
    umamiSrc: 'https://cloud.umami.is/script.js',
    plausibleDomain: ''
  };

  /**
   * Depoimentos. A seção só aparece quando esta lista tem pelo menos um item.
   * Use apenas relatos reais, com autorização de quem escreveu.
   *  - name, role, company: quem falou (role e company são opcionais)
   *  - quote:     o texto, nas palavras da pessoa (pode ajustar pontuação, não o sentido)
   *  - highlight: trecho do quote para destacar (opcional, precisa existir no quote)
   *  - quoteEn:   versão em inglês, aprovada pela pessoa (opcional; sem ela, o original aparece)
   *  - project:   o que a DevGenius fez (ex.: 'Site institucional')
   *  - photo:     foto quadrada em assets/images/depoimentos/ (opcional; sem ela, iniciais)
   *  - source:    onde foi escrito: 'WhatsApp', 'Google', 'Instagram', 'E-mail'...
   *  - sourceUrl: link público para o original, se houver (ex.: avaliação no Google)
   *  - date:      'AAAA-MM'
   *
   * Exemplo (apague as barras para usar, trocando pelos dados reais):
   * {
   *   name: 'Nome Sobrenome', role: 'Cargo', company: 'Empresa',
   *   quote: 'Texto do cliente…', highlight: 'trecho em destaque',
   *   project: 'Site institucional', photo: null,
   *   source: 'WhatsApp', sourceUrl: null, date: '2026-11'
   * }
   */
  const TESTIMONIALS = [];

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
      description: 'Projeto da própria DevGenius para apresentar a marca, a história, as soluções e os parceiros. Foi construído com HTML, CSS e JavaScript puros, sem frameworks, com Three.js para os objetos 3D, priorizando desempenho, acessibilidade e uma experiência visual marcante.',
      highlights: [
        'Objetos 3D com metal e vidro renderizados em tempo real, que reagem ao mouse e giram ao arrastar',
        'Navegação com indicação da seção ativa e menu móvel animado',
        'Animações que respeitam a preferência de movimento reduzido',
        'Layout responsivo pensado para celular, tablet e desktop'
      ],
      tech: ['HTML5', 'CSS3', 'JavaScript', 'Three.js', 'WebGL'],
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
  // Idioma: definido pelo i18n.js (pt ou en). t() traduz textos montados aqui.
  const LANG = window.DG_LANG === 'en' ? 'en' : 'pt';
  const t = (str) => (window.DG_T ? window.DG_T(str) : str);

  // Estatísticas: envia um evento ao serviço configurado (se houver).
  function track(name, data) {
    try {
      if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, data);
      else if (typeof window.plausible === 'function') window.plausible(name, data ? { props: data } : undefined);
    } catch (err) { /* estatística nunca quebra o site */ }
  }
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
    window.matchMedia('(min-width: 1280px)').addEventListener('change', (e) => { if (e.matches) openMenu(false); });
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

  /* 5. Objeto 3D do hero: ver scene3d.js (Three.js, carregado como módulo) */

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
              <span class="spec__row"><span>Tecnologias</span><span>${p.tech.map((x) => escapeHTML(t(x))).join(' · ')}</span></span>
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
              <span class="project__tech">${p.tech.map((x) => escapeHTML(t(x))).join(' · ')}</span>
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
      document.dispatchEvent(new CustomEvent('devgenius:service', { detail: i }));
    };
    items.forEach((el, i) => {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') activate(i); });
      el.addEventListener('click', () => activate(i));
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

  /* 6. Processo: a linha acende e o ponto da marca percorre as etapas ---- */
  function initProcess() {
    const track = $('[data-process]');
    if (!track) return;
    const steps = $$('.step', track);
    const n = steps.length;
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = track.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 quando o topo da trilha chega a 80% da tela; 1 quando ela termina de passar.
      const p = prefersReduced() ? 1 : clamp((vh * 0.8 - r.top) / Math.max(1, r.height + vh * 0.25), 0, 1);
      track.style.setProperty('--p', p.toFixed(4));
      steps.forEach((el, i) => el.classList.toggle('is-on', p >= (n > 1 ? i / (n - 1) : 0) - 0.02));
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    reducedMotionQuery.addEventListener('change', onScroll);
    update();
  }

  /* 8b. Projetos: inclinação 3D e reflexo que seguem o mouse ------------- */
  function initProjectTilt() {
    if (!finePointer) return;
    const grid = $('[data-project-grid]');
    if (!grid) return;
    let frame = null;
    const reset = (el) => { el.classList.remove('is-tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
    grid.addEventListener('pointermove', (e) => {
      if (prefersReduced()) return;
      const el = e.target.closest('.project__frame, .project__stage');
      if (frame && frame !== el) reset(frame);
      frame = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      el.classList.add('is-tilting');
    });
    grid.addEventListener('pointerleave', () => { if (frame) reset(frame); frame = null; });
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

    const viaEmail = /^https:\/\//.test(CONTACT_CONFIG.formEndpoint || '');
    const submitBtn = $('[data-submit]', form);
    const submitLabel = $('[data-submit-label]', form);
    const note = $('.form__config', form);
    if (viaEmail) {
      if (submitLabel) submitLabel.textContent = t('Enviar mensagem');
      if (note) note.textContent = t('Sua mensagem chega direto no e-mail da DevGenius. Se preferir, a conversa também pode seguir pelo WhatsApp.');
    }

    const showStatus = (type, html) => {
      const icons = { info: 'i-chat', error: 'i-alert', success: 'i-check' };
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
        showStatus('error', t('Revise os campos destacados antes de enviar.'));
        return;
      }

      const data = Object.fromEntries(new FormData(form).entries());
      const text = (LANG === 'en' ? [
        `Hi, DevGenius! My name is ${data.nome.trim()}.`,
        `Email: ${data.email.trim()}`,
        `Subject: ${data.assunto.trim()}`
      ] : [
        `Olá, DevGenius! Meu nome é ${data.nome.trim()}.`,
        `E-mail: ${data.email.trim()}`,
        `Assunto: ${data.assunto.trim()}`
      ]).concat(['', data.mensagem.trim()]).join('\n');
      const url = `https://wa.me/${CONTACT_CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
      const waButton = (label) =>
        `<a class="btn btn--small btn--primary form__status__link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">` +
        `${icon('i-chat')}<span>${escapeHTML(label)}</span></a>`;

      if (viaEmail) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        showStatus('info', t('Enviando sua mensagem…'));
        const body = new FormData(form);
        body.append('_subject', `Site DevGenius: ${data.assunto.trim()}`);
        body.append('idioma', LANG);
        fetch(CONTACT_CONFIG.formEndpoint, { method: 'POST', body, headers: { Accept: 'application/json' } })
          .then((res) => {
            if (!res.ok) throw new Error(String(res.status));
            track('formulario', { via: 'email' });
            form.reset();
            inputs.forEach((input) => input.closest('.field').classList.remove('is-valid', 'is-invalid'));
            showStatus('success',
              `<span>${escapeHTML(t('Mensagem enviada! A DevGenius vai responder no e-mail que você informou.'))}</span>` +
              waButton(t('Prefere o WhatsApp? Abrir conversa')));
          })
          .catch(() => {
            showStatus('error',
              `<span>${escapeHTML(t('Não foi possível enviar agora. Você pode mandar a mesma mensagem pelo WhatsApp.'))}</span>` +
              waButton(t('Abrir conversa no WhatsApp')));
          })
          .finally(() => { submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy'); });
        return;
      }
      track('formulario', { via: 'whatsapp' });

      // Tenta abrir a conversa; o botão abaixo serve de alternativa caso o navegador bloqueie.
      const opener = document.createElement('a');
      opener.href = url;
      opener.target = '_blank';
      opener.rel = 'noopener noreferrer';
      document.body.appendChild(opener);
      opener.click();
      opener.remove();

      showStatus('info', (LANG === 'en'
        ? '<span>Your message is ready in WhatsApp. Check the details and tap <strong>send</strong> in the chat to finish. If WhatsApp did not open, use the button below.</span>'
        : '<span>Sua mensagem está pronta no WhatsApp. Confira os dados e toque em <strong>enviar</strong> na conversa para concluir. ' +
          'Se o WhatsApp não abriu, use o botão abaixo.</span>') +
        waButton(t('Abrir conversa no WhatsApp')));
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

  /* 11b. Depoimentos ------------------------------------------------------ */
  const MONTHS = {
    pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };

  function testimonialCard(d, i) {
    const quote = (LANG === 'en' && d.quoteEn) ? d.quoteEn : d.quote;
    const lang = (LANG === 'en' && !d.quoteEn) ? ' lang="pt-BR"' : '';
    let body = escapeHTML(quote);
    const hl = LANG === 'en' && d.quoteEn ? d.highlightEn : d.highlight;
    if (hl && quote.includes(hl)) body = body.replace(escapeHTML(hl), `<mark>${escapeHTML(hl)}</mark>`);
    const initials = d.name.trim().split(/\s+/).filter(Boolean);
    const ini = (initials[0][0] + (initials.length > 1 ? initials[initials.length - 1][0] : '')).toUpperCase();
    const avatar = d.photo
      ? `<img src="${escapeHTML(d.photo)}" alt="" width="96" height="96" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${escapeHTML(ini)}</span>`;
    const who = [d.role, d.company].filter(Boolean).map(escapeHTML).join(' · ');
    const m = /^(\d{4})-(\d{2})$/.exec(d.date || '');
    const when = m ? `${MONTHS[LANG][Number(m[2]) - 1]} ${m[1]}` : '';
    const src = d.source ? `${escapeHTML(t('via'))} ${escapeHTML(d.source)}` : '';
    const srcHTML = d.sourceUrl
      ? `<a href="${escapeHTML(d.sourceUrl)}" target="_blank" rel="noopener noreferrer">${src || escapeHTML(t('ver original'))}${icon('i-arrow-up-right')}<span class="sr-only"> ${escapeHTML(t('(abre em nova aba)'))}</span></a>`
      : src;
    const meta = [srcHTML, when].filter(Boolean).join('<span aria-hidden="true"> · </span>');
    return `
      <li class="testimonial${i === 0 ? ' testimonial--featured' : ''}" data-reveal>
        <figure>
          <svg class="testimonial__mark icon" aria-hidden="true"><use href="#i-quote"/></svg>
          <blockquote class="testimonial__quote"${lang}><p>${body}</p></blockquote>
          <figcaption class="testimonial__who">
            <span class="testimonial__avatar">${avatar}</span>
            <span class="testimonial__id"><strong>${escapeHTML(d.name)}</strong>${who ? `<span>${who}</span>` : ''}</span>
          </figcaption>
          <p class="testimonial__meta">${d.project ? `<span class="tag">${escapeHTML(t(d.project))}</span>` : ''}${meta ? `<span>${meta}</span>` : ''}</p>
        </figure>
      </li>`;
  }

  function initTestimonials() {
    const section = $('[data-testimonials]');
    const list = $('[data-testimonial-list]');
    const valid = TESTIMONIALS.filter((d) => d && d.name && d.quote);
    if (!section || !list || !valid.length) return;
    list.innerHTML = valid.map(testimonialCard).join('');
    list.classList.toggle('is-single', valid.length === 1);
    section.hidden = false;
    $$('[data-testimonials-link]').forEach((a) => { a.hidden = false; });
  }

  /* 11c. Atalho fixo do WhatsApp ------------------------------------------ */
  // Aparece depois do hero e some quando o formulário de contato está na tela.
  // Botão Jogar: a página de jogos (e o jogo) abre no idioma em que o site está.
  function initGamesLink() {
    $$('[data-games-link]').forEach((a) => { a.href = `jogos/?lang=${LANG}`; });
  }

  function initWaFloat() {
    const btn = $('[data-wa-float]');
    if (!btn) return;
    const hello = LANG === 'en'
      ? 'Hi, DevGenius! I found you through the website and would like to talk about a project.'
      : 'Olá, DevGenius! Vim pelo site e quero conversar sobre um projeto.';
    btn.href = `https://wa.me/${CONTACT_CONFIG.whatsapp}?text=${encodeURIComponent(hello)}`;
    const hero = $('.hero');
    const contact = $('#contato');
    const footer = $('.footer');
    let pastHero = false;
    let nearContact = false;
    const update = () => {
      const show = pastHero && !nearContact && !document.body.classList.contains('is-locked');
      btn.classList.toggle('is-visible', show);
      btn.setAttribute('aria-hidden', String(!show));
      btn.tabIndex = show ? 0 : -1;
    };
    if (!('IntersectionObserver' in window)) { pastHero = true; update(); return; }
    if (hero) new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; update(); }, { threshold: 0.15 }).observe(hero);
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      nearContact = seen.size > 0;
      update();
    });
    [contact, footer].filter(Boolean).forEach((el) => io.observe(el));
    // O menu móvel e o detalhe de projeto travam a página: o atalho sai junto.
    new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* 11d. Estatísticas ------------------------------------------------------ */
  function initAnalytics() {
    const c = ANALYTICS_CONFIG;
    const add = (src, attrs) => {
      const sc = document.createElement('script');
      sc.defer = true;
      sc.src = src;
      Object.entries(attrs).forEach(([k, v]) => sc.setAttribute(k, v));
      document.head.appendChild(sc);
    };
    if (c.umamiWebsiteId) add(c.umamiSrc, { 'data-website-id': c.umamiWebsiteId });
    else if (c.plausibleDomain) add('https://plausible.io/js/script.js', { 'data-domain': c.plausibleDomain });
    else return;

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a, button');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (/wa\.me\//.test(href)) {
        const where = a.closest('[data-wa-float]') ? 'atalho' : a.closest('.footer') ? 'rodape' : a.closest('.form') ? 'formulario' : 'pagina';
        track('whatsapp', { local: where });
      } else if (href === '#contato') {
        track('contato', { local: a.closest('.hero') ? 'hero' : a.closest('.nav') ? 'menu' : 'pagina' });
      } else if (a.matches('[data-lang-switch]')) {
        track('idioma', { para: LANG === 'en' ? 'pt' : 'en' });
      } else if (a.closest('[data-project]')) {
        track('projeto', { id: a.closest('[data-project]').getAttribute('data-project') || '' });
      } else if (a.matches('[data-games-link]')) {
        track('jogos');
      } else if (a.matches('[data-site-creator]')) {
        track('site-creator', { local: a.closest('.footer') ? 'rodape' : a.closest('.mobile-menu') ? 'menu-movel' : 'menu' });
      } else if (a.matches('[data-teaser-skip]')) {
        track('abertura-pulada');
      }
    }, true);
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

  /* 13. Tela de carregamento ------------------------------------------- */
  // Fica no mínimo LOADER_MIN_MS e termina quando a cena 3D estiver pronta
  // (evento devgenius:3d-ready do scene3d.js), no máximo LOADER_MAX_MS.
  const LOADER_MIN_MS = 1600;
  const LOADER_MAX_MS = 4500;
  let sceneReady = false;
  document.addEventListener('devgenius:3d-ready', () => { sceneReady = true; });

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
    let shown = 0;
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
      const elapsed = now - start;
      // Progresso real: sobe até 90% enquanto a cena 3D carrega e completa quando ela fica pronta.
      const ready = sceneReady || !!document.documentElement.dataset.three;
      const target = ready ? Math.min(1, elapsed / LOADER_MIN_MS) : Math.min(0.9, 0.9 * (1 - Math.exp(-elapsed / 900)));
      shown = Math.max(shown, lerp(shown, target, 0.12));
      if (ready && elapsed >= LOADER_MIN_MS) shown = 1;
      if (bar) bar.style.setProperty('--p', shown.toFixed(4));
      if (count) count.textContent = String(Math.round(shown * 100));
      if ((ready && elapsed >= LOADER_MIN_MS) || elapsed >= LOADER_MAX_MS) finish();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // Garante o fim mesmo com a aba em segundo plano (rAF pausado).
    setTimeout(finish, LOADER_MAX_MS + 400);
  }

  /* 13b. Abertura em vídeo -------------------------------------------- */
  // Teaser de 5 s (16:9 no computador, 9:16 no celular) que termina no
  // mesmo enquadramento do hero e some em fade, sem tela de carregamento.
  // Se o vídeo não começar a tocar em TEASER_START_MS, cai na tela de carregamento.
  const TEASER_START_MS = 2500;
  const TEASER_HOLD_MS = 1800; // espera extra (no último quadro) pela cena 3D
  const TEASER_MAX_MS = 9000;
  const TEASER_COVER_TOL = 0.08;

  function teaserSource(v) {
    if (v.getAttribute('src')) return;
    const kind = window.innerWidth / window.innerHeight < 1 ? 'mobile' : 'pc';
    v.poster = `assets/video/teaser-${kind}-poster.jpg`;
    v.src = `assets/video/teaser-${kind}.mp4`;
  }

  function runTeaser(onEnd, onFail) {
    const root = document.documentElement;
    const box = $('[data-teaser]');
    const v = box && $('[data-teaser-video]', box);
    if (!root.classList.contains('teaser-on') || !v) return false;
    const skip = $('[data-teaser-skip]', box);
    const sound = $('[data-teaser-sound]', box);
    const loader = $('[data-loader]');
    loaderBusy = true;
    document.body.classList.add('is-locked');
    box.classList.remove('is-done');
    box.removeAttribute('aria-hidden');
    teaserSource(v);

    let over = false;
    const timers = [];
    // Encaixe: tela cheia só quando a proporção da tela é quase a do vídeo
    // (até TEASER_COVER_TOL de diferença); senão, vídeo inteiro + fundo desfocado.
    const fill = $('[data-teaser-fill]', box);
    const fillCtx = fill && fill.getContext('2d');
    const fit = () => {
      const va = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : (/mobile/.test(v.src) ? 9 / 16 : 16 / 9);
      const ra = window.innerWidth / window.innerHeight;
      box.classList.toggle('is-cover', Math.abs(ra / va - 1) <= TEASER_COVER_TOL);
    };
    const paint = () => {
      if (over) return;
      if (fillCtx && v.readyState >= 2 && !box.classList.contains('is-cover')) {
        try { fillCtx.drawImage(v, 0, 0, fill.width, fill.height); } catch (e) { /* quadro indisponível */ }
      }
      requestAnimationFrame(paint);
    };
    fit();
    v.addEventListener('loadedmetadata', fit);
    window.addEventListener('resize', fit);
    requestAnimationFrame(paint);
    const onKey = (e) => { if (e.key === 'Escape') finish(true); };
    const onSkip = () => finish(true);
    const onSound = () => {
      v.muted = !v.muted;
      if (!v.muted && v.paused) v.play().catch(() => {});
      sound.setAttribute('aria-pressed', String(!v.muted));
      sound.textContent = t(v.muted ? 'Ativar som' : 'Som ligado');
    };
    const onError = () => finish(false);
    const onEnded = () => {
      const t0 = performance.now();
      const wait = () => {
        if (over) return;
        if (sceneReady || root.dataset.three || performance.now() - t0 > TEASER_HOLD_MS) finish(true);
        else setTimeout(wait, 100);
      };
      wait();
    };
    function finish(ok) {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      v.removeEventListener('ended', onEnded);
      v.removeEventListener('error', onError);
      document.removeEventListener('keydown', onKey);
      v.removeEventListener('loadedmetadata', fit);
      window.removeEventListener('resize', fit);
      if (skip) skip.removeEventListener('click', onSkip);
      if (sound) sound.removeEventListener('click', onSound);
      loaderBusy = false;
      document.body.classList.remove('is-locked');
      if (!ok) {
        v.pause();
        root.classList.remove('teaser-on');
        onFail();
        return;
      }
      if (loader) { loader.classList.add('is-done'); loader.setAttribute('aria-hidden', 'true'); }
      box.classList.add('is-done');
      box.setAttribute('aria-hidden', 'true');
      onEnd();
      setTimeout(() => { v.pause(); root.classList.remove('teaser-on'); }, 800);
    }

    v.addEventListener('ended', onEnded);
    v.addEventListener('error', onError);
    document.addEventListener('keydown', onKey);
    if (skip) skip.addEventListener('click', onSkip);
    if (sound) sound.addEventListener('click', onSound);
    if (v.error) { finish(false); return true; }
    try { v.currentTime = 0; } catch (e) { /* ainda sem metadados */ }
    const p = v.play();
    if (p && p.catch) p.catch(() => finish(false));
    timers.push(setTimeout(() => { if (v.paused || v.currentTime < 0.05) finish(false); }, TEASER_START_MS));
    timers.push(setTimeout(() => finish(true), TEASER_MAX_MS));
    return true;
  }

  // Rodapé: repete o teaser (ou a tela de carregamento, com movimento reduzido).
  function replayTeaser() {
    const root = document.documentElement;
    const btn = $('[data-replay-loader]');
    if (prefersReduced() || loaderBusy || !$('[data-teaser-video]')) return false;
    if (btn) btn.setAttribute('aria-disabled', 'true');
    root.classList.add('teaser-on');
    const enter = () => {
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
      if (btn) btn.removeAttribute('aria-disabled');
      const title = $('.hero__title');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus({ preventScroll: true });
      }
    };
    const started = runTeaser(enter, () => {
      if (btn) btn.removeAttribute('aria-disabled');
      root.classList.add('is-ready');
      replayLoader();
    });
    if (!started) { root.classList.remove('teaser-on'); if (btn) btn.removeAttribute('aria-disabled'); return false; }
    root.classList.remove('is-ready');
    document.dispatchEvent(new CustomEvent('devgenius:replay'));
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return true;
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
    if (btn) btn.addEventListener('click', () => { if (!replayTeaser()) replayLoader(); });
  }

  function init() {
    document.documentElement.classList.add('js');
    const year = $('[data-year]');
    if (year) year.textContent = String(new Date().getFullYear());

    const steps = [initTheme, initReplay, initNav, initTestimonials, initReveal, initEvolution, initSolutions, initProcess, initLanding, initProjects, initProjectTilt, initNotebook,
      initContactForm, initCopy, initWaFloat, initGamesLink, initAnalytics];
    steps.forEach((fn) => {
      try { fn(); } catch (err) { /* Um módulo com falha não interrompe os demais. */ }
    });

    // Entrada do hero só depois da abertura em vídeo (ou da tela de carregamento).
    const enter = () => requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-ready')));
    if (!runTeaser(enter, () => runLoader(enter))) runLoader(enter);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
