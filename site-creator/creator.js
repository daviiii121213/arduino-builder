/* DevGenius Site Creator — lógica da ferramenta.
   Sem frameworks, sem backend, sem APIs de IA: tudo roda no navegador e fica salvo no localStorage. */
(function () {
  'use strict';

  var D = window.SC_DATA;
  var KEY = 'devgenius-site-creator-v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------------------------------ *
   * Descrição das 14 imagens (o ChatGPT não vê os arquivos, então o
   * prompt explica o que cada uma mostra e usa isso como texto alternativo).
   * ------------------------------------------------------------------ */
  var IMG_DESC = {
    'tecnologia/1': 'cubos 3D azuis interligados por uma rede de conexões, sobre fundo azul-escuro com brilho',
    'tecnologia/2': 'estação de trabalho clara com monitor exibindo código e gráficos, teclado e planta',
    'academia/1': 'barra olímpica com anilhas vermelhas e halter, sobre fundo preto com luz vermelha',
    'academia/2': 'kettlebells, anilhas e corda de pular em ambiente escuro com luz verde',
    'clinica/1': 'cruz médica azul-clara, estetoscópio e linha de batimento cardíaco em fundo claro',
    'clinica/2': 'recepção acolhedora com poltronas, quadro, janela ampla e planta em tons suaves',
    'restaurante/1': 'prato servido visto de cima, com talheres dourados sobre mesa de madeira escura',
    'restaurante/2': 'balcão com pão artesanal, taça de vinho, garrafa e luminárias pendentes em tons quentes',
    'imobiliaria/1': 'casa moderna de alto padrão ao entardecer, com janelas iluminadas e piscina',
    'imobiliaria/2': 'conjunto de edifícios corporativos azuis contra céu claro',
    'barbearia/1': 'poste de barbeiro clássico, tesoura e navalha douradas em moldura vintage',
    'barbearia/2': 'cadeira de barbeiro em couro diante de espelho redondo iluminado e prateleiras',
    'personalizado/1': 'formas abstratas em degradê roxo, verde-água e rosa com cartão translúcido',
    'personalizado/2': 'composição geométrica com círculo azul-marinho, quadrado laranja, círculo amarelo e triângulo verde'
  };

  /* Modelo completo de geração de cada segmento (direção para as 3 seções). */
  var SEG_GUIDE = {
    tecnologia: {
      hero: 'Título forte e direto; a imagem reforça o caráter tecnológico. Hierarquia clara entre título, subtítulo e botões.',
      sobre: 'Texto organizado em parágrafos curtos, transmitindo competência técnica sem jargões desnecessários.',
      tone: 'confiante, claro e moderno'
    },
    academia: {
      hero: 'Título de impacto, tipografia pesada e sensação de movimento; a imagem transmite energia e esforço.',
      sobre: 'Texto motivador e objetivo, destacando a proposta da academia com as palavras informadas.',
      tone: 'enérgico, motivador e direto'
    },
    clinica: {
      hero: 'Composição calma e arejada, com bastante respiro; a imagem transmite cuidado e acolhimento.',
      sobre: 'Texto acolhedor e fácil de ler, com boa entrelinha e contraste confortável.',
      tone: 'acolhedor, sereno e profissional'
    },
    restaurante: {
      hero: 'Imagem em grande destaque para despertar o apetite; título elegante e legível sobre o fundo.',
      sobre: 'Texto que convide à visita, com tipografia agradável e espaçamento generoso.',
      tone: 'convidativo, caloroso e sensorial'
    },
    imobiliaria: {
      hero: 'Imagem arquitetônica ampla, layout sofisticado e muito respiro; transmita credibilidade.',
      sobre: 'Texto institucional organizado, com aparência sólida e confiável.',
      tone: 'sofisticado, seguro e confiável'
    },
    barbearia: {
      hero: 'Tipografia marcante com personalidade; a imagem mostra o ambiente e as ferramentas do ofício.',
      sobre: 'Texto curto e com atitude, valorizando o cuidado no atendimento.',
      tone: 'autêntico, estiloso e próximo'
    },
    personalizado: {
      hero: 'Siga estritamente as cores, imagens e textos escolhidos; o layout deve servir ao conteúdo informado.',
      sobre: 'Apresente exatamente o texto informado, sem acrescentar conteúdo.',
      tone: 'fiel à identidade definida pelo usuário'
    }
  };

  var SECTION_NAME = { hero: 'Hero', sobre: 'Sobre', rodape: 'Rodapé' };
  var BTN_NAME = { primary: 'Botão principal', secondary: 'Botão secundário' };

  /* ------------------------------------------------------------------ *
   * Estado
   * ------------------------------------------------------------------ */
  function btnDefaults(primary) {
    return {
      enabled: !!primary,
      text: primary ? 'Fale conosco' : 'Saiba mais',
      bg: '#A6FF00', color: '#07090E',
      appearance: primary ? 'solid' : 'outline',
      radius: 10, pill: false,
      borderWidth: primary ? 0 : 1, borderColor: '#FFFFFF',
      action: primary ? { type: 'section', section: 'rodape' } : { type: 'section', section: 'sobre' }
    };
  }
  function defaults() {
    return {
      v: 1, step: 1, tab: 'hero', segment: null, model: null, colorsTouched: false, showAllImages: { hero: false, about: false },
      hero: { title: '', subtitle: '', image: '', bg: '#07090E', text: '#FFFFFF' },
      about: { title: '', desc: '', image: '', bg: '#0D1119', text: '#F4F6FA' },
      footer: { company: '', phone: '', whatsapp: '', email: '', address: '', socials: {}, bg: '#05070B', text: '#AEB5C4' },
      buttons: { primary: btnDefaults(true), secondary: btnDefaults(false) }
    };
  }
  function merge(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    Object.keys(base).forEach(function (k) {
      if (!(k in saved)) return;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], saved[k]);
      else base[k] = saved[k];
    });
    Object.keys(saved).forEach(function (k) { if (!(k in base)) base[k] = saved[k]; });
    return base;
  }
  var S = defaults();
  try { var raw = localStorage.getItem(KEY); if (raw) S = merge(defaults(), JSON.parse(raw)); } catch (e) { /* armazenamento indisponível */ }

  var saveT;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 150);
  }
  function get(path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, S); }
  function set(path, val) {
    var ks = path.split('.'), o = S;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  }
  function seg() { return D.segments.filter(function (s) { return s.id === S.segment; })[0] || null; }
  function model() { var s = seg(); return s && S.model != null ? s.models[S.model] : null; }

  /* ------------------------------------------------------------------ *
   * Utilidades de cor, telefone e link
   * ------------------------------------------------------------------ */
  var HEX = /^#[0-9a-f]{6}$/i;
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function lum(hex) {
    return rgb(hex).map(function (c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); })
      .reduce(function (a, c, i) { return a + c * [.2126, .7152, .0722][i]; }, 0);
  }
  function contrast(hex) { return lum(hex) > .4 ? '#07090E' : '#FFFFFF'; }
  function shade(hex, f) {
    return '#' + rgb(hex).map(function (c) { return Math.round(c * (1 - f)).toString(16).padStart(2, '0'); }).join('').toUpperCase();
  }
  function rgba(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + a + ')'; }
  function up(hex) { return String(hex || '').toUpperCase(); }

  function digits(s) { return String(s || '').replace(/\D+/g, ''); }
  function waNumber(s) {
    var d = digits(s);
    if (d.length === 10 || d.length === 11) d = '55' + d; // número brasileiro sem DDI
    return d.length >= 12 && d.length <= 15 ? d : '';
  }
  function waLink(num, msg) {
    var n = waNumber(num); if (!n) return '';
    return 'https://wa.me/' + n + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }
  function telLink(s) {
    var raw = String(s || '').trim(), d = digits(raw);
    if (d.length < 8) return '';
    if (raw.charAt(0) === '+') return 'tel:+' + d;
    if (d.charAt(0) === '0') return 'tel:' + d;               // 0800, 0300…
    if (d.length === 10 || d.length === 11) return 'tel:+55' + d;
    if (d.length >= 12) return 'tel:+' + d;
    return 'tel:' + d;
  }
  function normUrl(s) {
    var v = String(s || '').trim(); if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
    try { var u = new URL(v); return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.indexOf('.') > 0 ? u.href : ''; }
    catch (e) { return ''; }
  }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }

  function actionInfo(a) {
    a = a || {};
    if (a.type === 'section') {
      var id = a.section || 'sobre';
      return { ok: true, href: '#' + id, attrs: '', text: 'rola suavemente até a seção ' + SECTION_NAME[id] + ' (#' + id + ')', short: 'Vai para a seção ' + SECTION_NAME[id] };
    }
    if (a.type === 'whatsapp') {
      var l = waLink(a.whatsapp, a.message);
      if (!l) return { ok: false, short: 'Informe um número de WhatsApp válido' };
      return { ok: true, href: l, attrs: ' target="_blank" rel="noopener noreferrer"', text: 'abre uma conversa no WhatsApp com o número +' + waNumber(a.whatsapp) + (a.message ? ', já com a mensagem inicial "' + a.message + '"' : '') + ', em nova aba', short: 'Abre o WhatsApp +' + waNumber(a.whatsapp) };
    }
    if (a.type === 'link') {
      var u = normUrl(a.url);
      if (!u) return { ok: false, short: 'Informe um link válido' };
      return { ok: true, href: u, attrs: a.newTab ? ' target="_blank" rel="noopener noreferrer"' : '', text: 'abre o link externo ' + u + (a.newTab ? ' em uma nova aba' : ' na mesma aba'), short: 'Abre ' + u + (a.newTab ? ' (nova aba)' : '') };
    }
    if (a.type === 'phone') {
      var t = telLink(a.phone);
      if (!t) return { ok: false, short: 'Informe um telefone válido' };
      return { ok: true, href: t, attrs: '', text: 'inicia uma ligação telefônica para ' + t.slice(4), short: 'Liga para ' + t.slice(4) };
    }
    return { ok: false, short: 'Nenhuma ação definida' };
  }

  /* Estilo do botão: usado tanto na prévia quanto na descrição do prompt. */
  function btnCss(b) {
    var r = b.pill ? '999px' : b.radius + 'px';
    var border = b.borderWidth > 0 ? b.borderWidth + 'px solid ' + b.borderColor : 'none';
    var css = { borderRadius: r, color: b.color, border: border, background: b.bg };
    if (b.appearance === 'outline') { css.background = 'transparent'; if (!(b.borderWidth > 0)) css.border = '1px solid ' + b.borderColor; }
    if (b.appearance === 'soft') css.background = rgba(b.bg, .18);
    if (b.appearance === 'gradient') css.background = 'linear-gradient(135deg, ' + b.bg + ', ' + shade(b.bg, .28) + ')';
    if (b.appearance === 'text') { css.background = 'transparent'; css.border = 'none'; css.padding = '0 4px'; css.textDecoration = 'underline'; }
    return css;
  }
  function btnPromptStyle(b) {
    var r = b.pill ? 'Formato pílula (border-radius: 999px)' : 'Arredondamento: border-radius ' + b.radius + 'px';
    var bw = b.borderWidth > 0 ? 'borda de ' + b.borderWidth + 'px sólida na cor ' + up(b.borderColor) : 'sem borda';
    switch (b.appearance) {
      case 'outline':
        return 'Aparência "Contorno": fundo transparente, texto na cor ' + up(b.color) + ', ' + (b.borderWidth > 0 ? bw : 'borda de 1px sólida na cor ' + up(b.borderColor)) + '; ao passar o mouse, o fundo é preenchido com ' + up(b.bg) + ' e o texto passa para ' + contrast(b.bg) + '. ' + r + '.';
      case 'soft':
        return 'Aparência "Suave": fundo ' + up(b.bg) + ' com 18% de opacidade (' + rgba(b.bg, .18) + '), texto na cor ' + up(b.color) + ', ' + bw + '; no hover a opacidade do fundo sobe para 28%. ' + r + '.';
      case 'gradient':
        return 'Aparência "Gradiente": fundo linear-gradient(135deg, ' + up(b.bg) + ', ' + shade(b.bg, .28) + '), texto na cor ' + up(b.color) + ', ' + bw + '; no hover, leve aumento de brilho. ' + r + '.';
      case 'text':
        return 'Aparência "Somente texto": sem fundo e sem borda, texto na cor ' + up(b.color) + ' com sublinhado; no hover o sublinhado fica mais grosso.';
      default:
        return 'Aparência "Sólido": fundo ' + up(b.bg) + ', texto na cor ' + up(b.color) + ', ' + bw + '; no hover, leve elevação (translateY(-2px)) e sombra suave. ' + r + '.';
    }
  }
  function activeButtons() { return ['primary', 'secondary'].filter(function (k) { return S.buttons[k].enabled; }); }

  /* ------------------------------------------------------------------ *
   * Imagens
   * ------------------------------------------------------------------ */
  function imgPath(segId, n) { return 'assets/images/' + segId + '/imagem-' + n + '.svg'; }
  function imgKey(path) { var m = /images\/([^/]+)\/imagem-(\d)/.exec(path || ''); return m ? m[1] + '/' + m[2] : ''; }
  function allImages() {
    var out = [];
    D.segments.forEach(function (s) { out.push(imgPath(s.id, 1), imgPath(s.id, 2)); });
    return out;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ------------------------------------------------------------------ *
   * Paleta do modelo
   * ------------------------------------------------------------------ */
  function applyPalette(p) {
    S.hero.bg = p[0]; S.hero.text = p[1];
    S.about.bg = p[3]; S.about.text = p[4];
    S.footer.bg = p[5]; S.footer.text = p[6];
    var b1 = S.buttons.primary, b2 = S.buttons.secondary;
    b1.bg = p[2]; b1.color = contrast(p[2]); b1.borderColor = p[2];
    b2.bg = p[2]; b2.color = p[1]; b2.borderColor = p[1];
  }

  /* ------------------------------------------------------------------ *
   * Renderização
   * ------------------------------------------------------------------ */
  function maxStep() { return !S.segment ? 1 : S.model == null ? 2 : 5; }

  function renderSteps() {
    var m = maxStep();
    if (S.step > m) S.step = m;
    $$('[data-goto]', $('.sc-steps')).forEach(function (b) {
      var n = +b.dataset.goto;
      b.disabled = n > m;
      b.classList.toggle('is-done', n < S.step);
      if (n === S.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $$('.sc-panel').forEach(function (p) { p.hidden = +p.dataset.step !== S.step; });
    var host = $('.sc-panel[data-step="' + S.step + '"] [data-preview-host]');
    if (host) host.appendChild(previewEl());
    if (S.step === 2) { renderModels(); renderPhrases(); }
    if (S.step === 3) { renderTabs(); renderPickers(); }
    if (S.step === 4) renderBtnEditors();
    if (S.step === 5) renderPrompt();
    renderPreview();
  }

  function renderSegments() {
    $('[data-segments]').innerHTML = D.segments.map(function (s) {
      return '<button type="button" class="sc-card" data-seg="' + s.id + '" aria-pressed="' + (S.segment === s.id) + '">' +
        '<span class="sc-card__check" aria-hidden="true">✓</span>' +
        '<img class="sc-card__img" src="' + imgPath(s.id, 1) + '" alt="" loading="lazy" width="1600" height="1000">' +
        '<span class="sc-card__body"><span class="sc-card__title">' + esc(s.name) + '</span><span class="sc-card__text">' + esc(s.blurb) + '</span></span></button>';
    }).join('');
  }

  function renderModels() {
    var s = seg(); if (!s) return;
    $$('[data-seg-name]').forEach(function (e) { e.textContent = s.name; });
    $('[data-models]').innerHTML = s.models.map(function (m, i) {
      return '<button type="button" class="sc-card sc-card--model" data-model="' + i + '" aria-pressed="' + (S.model === i) + '">' +
        '<span class="sc-card__check" aria-hidden="true">✓</span>' +
        '<span class="sc-swatches" aria-hidden="true">' + m.palette.slice(0, 3).concat(m.palette[3]).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
        '<span class="sc-card__title">' + esc(m.name) + '</span><span class="sc-card__text">' + esc(m.prompt) + '</span></button>';
    }).join('');
    var note = $('[data-palette-note]');
    note.hidden = !(S.colorsTouched && S.model != null);
  }

  function renderPhrases() {
    var s = seg(); if (!s) return;
    var groups = [
      ['Título do Hero', 'hero.title', s.phrases.titles],
      ['Subtítulo do Hero', 'hero.subtitle', s.phrases.subtitles],
      ['Título do Sobre', 'about.title', s.phrases.aboutTitles],
      ['Descrição do Sobre', 'about.desc', s.phrases.aboutTexts]
    ];
    $('[data-phrases]').innerHTML = groups.map(function (g) {
      return '<div><h3>' + g[0] + '</h3><div class="sc-chips">' + g[2].map(function (t) {
        return '<button type="button" class="sc-chip" data-phrase="' + g[1] + '" data-text="' + esc(t) + '" aria-pressed="' + (get(g[1]) === t) + '">' + esc(t) + '</button>';
      }).join('') + '</div></div>';
    }).join('');
  }

  function renderTabs() {
    $$('[data-tab]').forEach(function (t) {
      var on = t.dataset.tab === S.tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    });
    $$('[data-tabpanel]').forEach(function (p) { p.hidden = p.dataset.tabpanel !== S.tab; });
  }

  function renderPickers() {
    ['hero', 'about'].forEach(function (which) {
      var box = $('[data-pick="' + which + '"]'); if (!box) return;
      var cur = S[which].image, own = [imgPath(S.segment, 1), imgPath(S.segment, 2)];
      var list = S.showAllImages[which] ? own.concat(allImages().filter(function (p) { return own.indexOf(p) < 0; })) : own;
      if (cur && list.indexOf(cur) < 0) list.push(cur);
      var html = '';
      if (which === 'about') html += '<button type="button" class="sc-pick__item sc-pick__item--none" data-img="" data-which="about" aria-pressed="' + (!cur) + '">Sem imagem</button>';
      html += list.map(function (p) {
        return '<button type="button" class="sc-pick__item" data-img="' + p + '" data-which="' + which + '" aria-pressed="' + (cur === p) + '" aria-label="' + esc(IMG_DESC[imgKey(p)] || p) + '"><img src="' + p + '" alt="" loading="lazy"></button>';
      }).join('');
      html += '<button type="button" class="sc-link sc-pick__more" data-more="' + which + '">' + (S.showAllImages[which] ? 'Mostrar só as do segmento' : 'Ver imagens de outros segmentos') + '</button>';
      box.innerHTML = html;
    });
  }

  function renderSocials() {
    $('[data-socials]').innerHTML = D.socials.map(function (s) {
      return '<label class="sc-social"><span>' + s.name + '</span><input type="url" data-social="' + s.id + '" placeholder="https://" value="' + esc(S.footer.socials[s.id] || '') + '"></label>';
    }).join('');
  }

  function syncInputs() {
    $$('[data-bind]').forEach(function (el) {
      var v = get(el.dataset.bind);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (document.activeElement !== el) el.value = v == null ? '' : v;
    });
    $$('[data-hex]').forEach(function (el) { if (document.activeElement !== el) { el.value = up(get(el.dataset.hex)); el.classList.remove('is-invalid'); } });
    $$('[data-when]').forEach(function (el) { el.hidden = !get(el.dataset.when); });
    ['primary', 'secondary'].forEach(function (k) {
      var info = actionInfo(S.buttons[k].action);
      $$('[data-action-summary="' + k + '"]').forEach(function (e) { e.textContent = 'Ação: ' + info.short + (info.ok ? '' : ' ⚠'); });
    });
  }

  /* Prévia: um único elemento reaproveitado entre as etapas 3 e 4. */
  var pv;
  function previewEl() {
    if (pv) return pv;
    pv = document.createElement('div');
    pv.innerHTML = '<div class="sc-pv"><div class="sc-pv__bar"><i></i><i></i><i></i><span>Prévia</span></div><div class="sc-pv__page" data-pv></div></div>' +
      '<p class="sc-pv__tip">Dica: clique com o botão direito em um botão da prévia para definir a ação dele.</p>';
    return pv;
  }
  function styleAttr(css) {
    return Object.keys(css).map(function (k) { return k.replace(/[A-Z]/g, function (m) { return '-' + m.toLowerCase(); }) + ':' + css[k]; }).join(';');
  }
  function renderPreview() {
    var page = previewEl().querySelector('[data-pv]');
    var h = S.hero, a = S.about, f = S.footer;
    var btns = activeButtons().map(function (k) {
      var b = S.buttons[k];
      return '<button type="button" class="pv-btn" data-btn-key="' + k + '" style="' + styleAttr(btnCss(b)) + '" title="Botão direito: configurar ação">' + esc(b.text || 'Botão') + '</button>';
    }).join('');
    var contacts = [];
    if (f.phone) contacts.push('Tel. ' + esc(f.phone));
    if (f.whatsapp) contacts.push('WhatsApp ' + esc(f.whatsapp));
    if (f.email) contacts.push(esc(f.email));
    D.socials.forEach(function (s) { if (f.socials[s.id]) contacts.push(s.name); });
    page.innerHTML =
      '<section class="pv-sec pv-hero' + (h.image ? '' : ' no-img') + '" style="background:' + h.bg + ';color:' + h.text + '">' +
        '<div><h2' + (h.title ? '' : ' class="pv-empty"') + '>' + esc(h.title || 'Seu título aparece aqui') + '</h2>' +
        (h.subtitle ? '<p>' + esc(h.subtitle) + '</p>' : '<p class="pv-empty">Subtítulo</p>') +
        '<div class="pv-btns">' + btns + '</div></div>' +
        (h.image ? '<img class="pv-img" src="' + h.image + '" alt="">' : '') + '</section>' +
      '<section class="pv-sec pv-about' + (a.image ? '' : ' no-img') + '" style="background:' + a.bg + ';color:' + a.text + '">' +
        (a.image ? '<img class="pv-img" src="' + a.image + '" alt="">' : '') +
        '<div><h3' + (a.title ? '' : ' class="pv-empty"') + '>' + esc(a.title || 'Título do Sobre') + '</h3>' +
        '<p' + (a.desc ? '' : ' class="pv-empty"') + '>' + esc(a.desc || 'Descrição da empresa') + '</p></div></section>' +
      '<footer class="pv-foot" style="background:' + f.bg + ';color:' + f.text + '">' +
        '<strong' + (f.company ? '' : ' class="pv-empty"') + '>' + esc(f.company || 'Nome da empresa') + '</strong>' +
        (contacts.length ? '<ul>' + contacts.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul>' : '') +
        (f.address ? '<span>' + esc(f.address) + '</span>' : '') + '</footer>';
  }

  function renderBtnEditors() {
    var box = $('[data-btn-editors]');
    box.innerHTML = activeButtons().map(function (k) {
      var b = S.buttons[k], p = 'buttons.' + k + '.';
      return '<div class="sc-bcard" data-bcard="' + k + '">' +
        '<div class="sc-bcard__head"><h3>' + BTN_NAME[k] + '</h3><button type="button" class="sc-chip" data-action-open="' + k + '">Ação…</button></div>' +
        '<div class="sc-bcard__sample" style="background:' + S.hero.bg + '"><button type="button" class="pv-btn" data-btn-key="' + k + '" style="' + styleAttr(btnCss(b)) + '">' + esc(b.text || 'Botão') + '</button></div>' +
        '<small class="sc-hint" data-action-summary="' + k + '"></small>' +
        '<label class="sc-field"><span>Texto</span><input type="text" data-bind="' + p + 'text" maxlength="40"></label>' +
        '<div class="sc-colors">' +
          '<label class="sc-color"><span>Cor de fundo</span><input type="color" data-bind="' + p + 'bg"><input type="text" data-hex="' + p + 'bg" maxlength="7" spellcheck="false" aria-label="Cor de fundo do botão em hexadecimal"></label>' +
          '<label class="sc-color"><span>Cor do texto</span><input type="color" data-bind="' + p + 'color"><input type="text" data-hex="' + p + 'color" maxlength="7" spellcheck="false" aria-label="Cor do texto do botão em hexadecimal"></label>' +
        '</div>' +
        '<div class="sc-field"><span>Aparência</span><div class="sc-seg">' + D.appearances.map(function (ap) {
          return '<button type="button" data-appear="' + k + '" data-val="' + ap.id + '" aria-pressed="' + (b.appearance === ap.id) + '">' + ap.name + '</button>';
        }).join('') + '</div>' + (b.appearance === 'outline' ? '<small class="sc-hint">No contorno, a cor de fundo aparece ao passar o mouse.</small>' : b.appearance === 'text' ? '<small class="sc-hint">Nesta aparência o botão não usa fundo nem borda.</small>' : '') + '</div>' +
        '<div class="sc-field"><span>Arredondamento</span><div class="sc-range"><input type="range" min="0" max="40" step="1" data-bind="' + p + 'radius" aria-label="Arredondamento em pixels"' + (b.pill ? ' disabled' : '') + '><output>' + (b.pill ? 'pílula' : b.radius + 'px') + '</output></div>' +
          '<label class="sc-switch"><input type="checkbox" data-bind="' + p + 'pill"><span>Formato pílula</span></label></div>' +
        '<div class="sc-field"><span>Bordas</span><div class="sc-range"><input type="range" min="0" max="6" step="1" data-bind="' + p + 'borderWidth" aria-label="Espessura da borda em pixels"><output>' + b.borderWidth + 'px</output></div>' +
          '<label class="sc-color"><span>Cor da borda</span><input type="color" data-bind="' + p + 'borderColor"><input type="text" data-hex="' + p + 'borderColor" maxlength="7" spellcheck="false" aria-label="Cor da borda em hexadecimal"></label></div>' +
        '</div>';
    }).join('') || '<p class="sc-note">Nenhum botão ativo.</p>';
    syncInputs();
  }

  /* ------------------------------------------------------------------ *
   * Motor de prompt
   * ------------------------------------------------------------------ */
  function q(s) { return '"' + String(s).trim() + '"'; }

  function buildPrompt() {
    var s = seg(), m = model(), g = SEG_GUIDE[s.id], h = S.hero, a = S.about, f = S.footer;
    var L = [];
    var push = function () { for (var i = 0; i < arguments.length; i++) L.push(arguments[i]); };
    var imgLine = function (path, role) {
      var d = IMG_DESC[imgKey(path)] || 'imagem selecionada';
      return '- Imagem: use o arquivo `' + path + '` (ilustração vetorial SVG 1600×1000, proporção 16:10, mostra ' + d + '). ' + role +
        ' Texto alternativo (alt): ' + q(d.charAt(0).toUpperCase() + d.slice(1)) + '.';
    };

    push('Você é um desenvolvedor front-end sênior e designer de interfaces. Crie uma landing page completa e pronta para publicar, em HTML5, CSS3 e JavaScript puro (sem frameworks e sem bibliotecas externas), com todo o conteúdo em português do Brasil.', '');

    push('## 1. Segmento e objetivo',
      '- Segmento: ' + s.name + '.',
      '- Objetivo da página: ' + s.focus + '.', '');

    push('## 2. Direção visual — modelo "' + m.name + '"',
      '- Direção de design: ' + q(m.prompt),
      '- Use essa direção para definir tipografia, espaçamentos, efeitos e animações. As cores, textos, imagens e botões definidos abaixo são obrigatórios e têm prioridade sobre a direção visual.',
      '- Tom visual e de linguagem: ' + g.tone + '.',
      '- Tipografia: escolha uma combinação profissional coerente com o modelo (uma fonte para títulos e outra para textos, ou uma família variável), carregada de forma otimizada.',
      '- Animações: entradas suaves e discretas ao rolar a página; desative-as quando o usuário tiver "prefers-reduced-motion: reduce".', '');

    push('## 3. Estrutura da página',
      '- A página tem exatamente três seções, nesta ordem: Hero (`<section id="hero">`), Sobre (`<section id="sobre">`) e Rodapé (`<footer id="rodape">`).',
      '- Não adicione outras seções, menus, depoimentos, preços, formulários ou qualquer conteúdo que não esteja descrito aqui.',
      '- Use `scroll-behavior: smooth` no `html` para que os links internos rolem suavemente.', '');

    // HERO
    push('## 4. Seção Hero (#hero)',
      '- Cor de fundo: ' + up(h.bg) + '. Cor dos textos: ' + up(h.text) + '.',
      '- Título (h1), use exatamente: ' + (h.title ? q(h.title) : '(não informado: deixe um único h1 com o nome da empresa' + (f.company ? ' ' + q(f.company) : '') + ')') + '.',
      h.subtitle ? '- Subtítulo (parágrafo logo abaixo do título), use exatamente: ' + q(h.subtitle) + '.' : '- Sem subtítulo: não crie texto abaixo do título.',
      h.image ? imgLine(h.image, 'No computador, o texto fica à esquerda e a imagem à direita, com cantos arredondados; no celular, a imagem vai para baixo do texto, ocupando toda a largura. Carregue-a sem lazy-load (é a primeira dobra).') : '- Sem imagem no Hero: o conteúdo ocupa a largura toda, com bastante respiro.',
      '- Orientação do segmento: ' + g.hero,
      '- Botões do Hero (lado a lado no computador, empilhados no celular com largura total): ' + activeButtons().map(function (k) { return BTN_NAME[k].toLowerCase() + ' ' + q(S.buttons[k].text); }).join(' e ') + '. Detalhes na seção 7.', '');

    // SOBRE
    push('## 5. Seção Sobre (#sobre)',
      '- Cor de fundo: ' + up(a.bg) + '. Cor dos textos: ' + up(a.text) + '.',
      '- Título (h2), use exatamente: ' + (a.title ? q(a.title) : '(não informado: use "Sobre")') + '.',
      a.desc ? '- Descrição, use exatamente o texto abaixo, mantendo as quebras de parágrafo:\n' + a.desc.trim().split(/\n+/).map(function (p) { return '  > ' + p.trim(); }).join('\n') : '- Descrição não informada: não invente texto; deixe apenas o título.',
      a.image ? imgLine(a.image, 'No computador, imagem e texto ficam lado a lado (imagem à esquerda); no celular, a imagem fica acima do texto. Use loading="lazy".') : '- Sem imagem nesta seção.',
      '- Orientação do segmento: ' + g.sobre, '');

    // RODAPÉ
    var ft = [];
    ft.push('- Cor de fundo: ' + up(f.bg) + '. Cor dos textos: ' + up(f.text) + '.');
    ft.push(f.company ? '- Nome da empresa: ' + q(f.company) + '.' : '- Nome da empresa: não informado (não exibir).');
    if (f.phone) { var tl = telLink(f.phone); ft.push('- Telefone: exiba ' + q(f.phone) + (tl ? ' como link `<a href="' + tl + '">` (toque para ligar)' : '') + '.'); }
    if (f.whatsapp) { var wl = waLink(f.whatsapp); ft.push('- WhatsApp: exiba ' + q(f.whatsapp) + (wl ? ' como link `<a href="' + wl + '" target="_blank" rel="noopener noreferrer">`' : '') + ', com ícone do WhatsApp em SVG.'); }
    if (f.email) ft.push('- E-mail: exiba ' + q(f.email.trim()) + ' como link `<a href="mailto:' + f.email.trim() + '">`.');
    var soc = D.socials.filter(function (x) { return normUrl(f.socials[x.id]); });
    if (soc.length) ft.push('- Redes sociais (ícones SVG com aria-label, abrindo em nova aba com rel="noopener noreferrer"): ' + soc.map(function (x) { return x.name + ' → ' + normUrl(f.socials[x.id]); }).join('; ') + '.');
    if (f.address) ft.push('- Endereço: ' + q(f.address.trim()) + '.');
    ft.push('- Linha final: "© {ano atual}' + (f.company ? ' ' + f.company.trim() : '') + '", com o ano gerado por JavaScript.');
    var missing = [];
    if (!f.phone) missing.push('telefone'); if (!f.whatsapp) missing.push('WhatsApp'); if (!f.email) missing.push('e-mail');
    if (!soc.length) missing.push('redes sociais'); if (!f.address) missing.push('endereço');
    if (missing.length) ft.push('- Não informados (não exibir e não inventar): ' + missing.join(', ') + '.');
    push.apply(null, ['## 6. Rodapé (#rodape)'].concat(ft, ['']));

    // BOTÕES
    push('## 7. Botões: aparência e comportamento');
    activeButtons().forEach(function (k, i) {
      var b = S.buttons[k], info = actionInfo(b.action);
      push('### 7.' + (i + 1) + ' ' + BTN_NAME[k] + ' (Hero)',
        '- Texto exato: ' + q(b.text || 'Botão') + '.',
        '- ' + btnPromptStyle(b),
        '- Altura mínima de 48px, padding horizontal confortável, peso de fonte 600–700, transição de 0.25s e estado :focus-visible com contorno visível.',
        info.ok
          ? '- Comportamento ao clicar: ' + info.text + '. Implemente como `<a href="' + info.href + '"' + info.attrs + '>`' + (b.action.type === 'section' ? ' (rolagem suave até o destino).' : '.')
          : '- Comportamento ao clicar: ainda não configurado corretamente (' + info.short.toLowerCase() + ').');
    });
    push('');

    push('## 8. Responsividade',
      '- Abordagem mobile-first, sem rolagem horizontal em nenhuma largura entre 320px e 1920px.',
      '- Pontos de quebra sugeridos: 480px, 768px, 1024px e 1280px. Conteúdo centralizado com largura máxima de 1200px e margens laterais fluidas.',
      '- Tamanhos de fonte fluidos com clamp(); o título do Hero deve caber sem cortar palavras no celular.',
      '- Áreas de toque de pelo menos 44×44px; botões ocupam a largura total abaixo de 480px.',
      '- Imagens com `width: 100%`, `height: auto` e `object-fit: cover`, sem distorção.', '');

    push('## 9. Qualidade',
      '- HTML semântico (header/main/section/footer), um único h1, `lang="pt-BR"`, meta viewport, `<title>` e meta description baseados nos textos informados.',
      '- Contraste legível mantendo as cores exatas informadas; se algum texto ficar ilegível, ajuste apenas sombra ou sobreposição, nunca a cor escolhida.',
      '- Código limpo e comentado, separado em `index.html`, `style.css` e `script.js`; imagens na pasta `assets/images/` com os caminhos exatos citados acima.', '');

    push('## 10. Regras finais',
      '- Não altere nenhuma escolha deste prompt: textos, cores (' + [h.bg, h.text, a.bg, a.text, f.bg, f.text].map(up).join(', ') + '), imagens, links, números e ações dos botões devem ser usados exatamente como estão.',
      '- Não invente informações comerciais (preços, endereços, telefones, horários, números, prêmios, depoimentos ou clientes).',
      '- Não ignore nenhuma configuração descrita aqui.',
      '- Entregue a estrutura de arquivos e o código completo de cada arquivo.');
    return L.join('\n');
  }

  function checks() {
    var out = [], h = S.hero, a = S.about, f = S.footer;
    var add = function (ok, text) { out.push({ ok: ok, text: text }); };
    add(true, 'Segmento: ' + seg().name + ' · Modelo: ' + model().name);
    add(!!h.title, h.title ? 'Título do Hero definido' : 'Título do Hero vazio: o prompt pede para usar o nome da empresa');
    add(!!h.image, h.image ? 'Imagem do Hero selecionada' : 'Hero sem imagem');
    add(!!a.desc, a.desc ? 'Descrição do Sobre definida' : 'Descrição do Sobre vazia');
    add(!!f.company, f.company ? 'Nome da empresa definido' : 'Nome da empresa vazio');
    if (f.email && !validEmail(f.email)) add(false, 'O e-mail do rodapé parece incompleto');
    if (f.whatsapp && !waNumber(f.whatsapp)) add(false, 'O WhatsApp do rodapé precisa do DDD');
    if (f.phone && !telLink(f.phone)) add(false, 'O telefone do rodapé parece incompleto');
    D.socials.forEach(function (s) { if (f.socials[s.id] && !normUrl(f.socials[s.id])) add(false, 'Link do ' + s.name + ' inválido: ele foi deixado de fora'); });
    activeButtons().forEach(function (k) {
      var info = actionInfo(S.buttons[k].action);
      add(info.ok, BTN_NAME[k] + ': ' + info.short);
    });
    return out;
  }

  function renderPrompt() {
    var text = buildPrompt();
    $('[data-prompt]').value = text;
    $('[data-count]').textContent = text.length.toLocaleString('pt-BR') + ' caracteres';
    $('[data-checks]').innerHTML = checks().map(function (c) { return '<li class="' + (c.ok ? '' : 'is-warn') + '">' + esc(c.text) + '</li>'; }).join('');
    var imgs = [S.hero.image, S.about.image].filter(Boolean).filter(function (p, i, arr) { return arr.indexOf(p) === i; });
    $('[data-files]').innerHTML = imgs.length ? 'Imagens usadas no prompt (baixe e coloque na mesma pasta do site): ' +
      imgs.map(function (p) { return '<a href="' + p + '" download="' + p.split('/').slice(-2).join('-') + '">' + p + '</a>'; }).join(' · ') : '';
  }

  /* ------------------------------------------------------------------ *
   * Modal de ação do botão
   * ------------------------------------------------------------------ */
  var modal = $('[data-modal]'), form = $('[data-modal-form]'), modalKey = null, lastFocus = null;
  $('[data-sections]').innerHTML = D.sections.map(function (s) { return '<option value="' + s.id + '">' + s.name + '</option>'; }).join('');

  function readForm() {
    var fd = form.elements;
    var type = (form.querySelector('input[name="atype"]:checked') || {}).value;
    return { type: type, section: fd.section.value, whatsapp: fd.whatsapp.value.trim(), message: fd.message.value.trim(), url: fd.url.value.trim(), newTab: fd.newTab.checked, phone: fd.phone.value.trim() };
  }
  function refreshModal() {
    var a = readForm();
    $$('.sc-optbody', form).forEach(function (b) { b.hidden = b.dataset.for !== a.type; });
    var info = actionInfo(a), res = $('[data-modal-result]');
    res.textContent = a.type ? (info.ok ? 'Resultado: ' + info.short + (info.href.charAt(0) === '#' ? '' : ' → ' + info.href) : info.short) : 'Escolha uma ação.';
    res.classList.toggle('is-error', !!a.type && !info.ok);
  }
  function openModal(key) {
    if (!S.buttons[key]) return;
    modalKey = key; lastFocus = document.activeElement;
    var a = S.buttons[key].action || {}, fd = form.elements;
    $$('input[name="atype"]', form).forEach(function (r) { r.checked = r.value === a.type; });
    fd.section.value = a.section || 'sobre';
    fd.whatsapp.value = a.whatsapp != null ? a.whatsapp : (S.footer.whatsapp || '');
    fd.message.value = a.message || '';
    fd.url.value = a.url || '';
    fd.newTab.checked = a.newTab != null ? !!a.newTab : true;
    fd.phone.value = a.phone != null ? a.phone : (S.footer.phone || '');
    $('[data-modal-kicker]').textContent = BTN_NAME[key] + ' · ' + q(S.buttons[key].text || 'Botão');
    modal.hidden = false;
    refreshModal();
    (form.querySelector('input[name="atype"]:checked') || form.querySelector('input[name="atype"]')).focus();
  }
  function closeModal() { modal.hidden = true; modalKey = null; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  form.addEventListener('input', refreshModal);
  form.addEventListener('change', refreshModal);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = readForm(), info = actionInfo(a);
    if (!a.type || !info.ok) { refreshModal(); var bad = form.querySelector('.sc-optbody:not([hidden]) input'); if (bad) bad.focus(); return; }
    var clean = { type: a.type };
    if (a.type === 'section') clean.section = a.section;
    if (a.type === 'whatsapp') { clean.whatsapp = a.whatsapp; clean.message = a.message; }
    if (a.type === 'link') { clean.url = a.url; clean.newTab = a.newTab; }
    if (a.type === 'phone') clean.phone = a.phone;
    S.buttons[modalKey].action = clean;
    toast(BTN_NAME[modalKey] + ': ' + info.short);
    closeModal(); save(); syncInputs();
  });
  $$('[data-modal-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') { // mantém o foco dentro do modal
      var f = $$('input:not([hidden]), select, button', form).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  var toastT;
  function toast(msg) {
    var t = $('[data-toast]'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }

  /* ------------------------------------------------------------------ *
   * Eventos
   * ------------------------------------------------------------------ */
  function go(n) {
    if (n > maxStep()) toast(!S.segment ? 'Escolha um segmento primeiro.' : 'Escolha um modelo visual para continuar.');
    n = Math.max(1, Math.min(n, maxStep()));
    S.step = n; save(); renderSteps(); syncInputs();
    var top = $('.sc-steps'); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: 'smooth' });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a'); if (!t) return;
    var d = t.dataset;
    if (d.goto) return go(+d.goto);
    if (d.seg) {
      var prev = S.segment;
      S.segment = d.seg;
      if (prev !== d.seg) {
        S.model = null;
        // Troca as imagens padrão do segmento anterior pelas do novo (escolhas de outros segmentos ficam).
        if (!S.hero.image || (prev && S.hero.image.indexOf('/' + prev + '/') > -1)) S.hero.image = imgPath(d.seg, 1);
        if (!prev || S.about.image.indexOf('/' + prev + '/') > -1) S.about.image = imgPath(d.seg, 2);
      }
      renderSegments(); save(); return go(2);
    }
    if (d.model != null && t.classList.contains('sc-card--model')) {
      S.model = +d.model;
      if (!S.colorsTouched) applyPalette(model().palette);
      save(); renderModels(); renderSteps(); return;
    }
    if (t.hasAttribute('data-apply-palette')) { applyPalette(model().palette); S.colorsTouched = false; save(); renderModels(); syncInputs(); renderPreview(); toast('Paleta do modelo aplicada'); return; }
    if (d.phrase) { set(d.phrase, d.text); save(); renderPhrases(); syncInputs(); renderPreview(); toast('Frase aplicada: você pode editá-la no editor'); return; }
    if (d.tab) { S.tab = d.tab; save(); renderTabs(); return; }
    if (d.img != null && d.which) { S[d.which].image = d.img; save(); renderPickers(); renderPreview(); return; }
    if (d.more) { S.showAllImages[d.more] = !S.showAllImages[d.more]; save(); renderPickers(); return; }
    if (d.actionOpen) return openModal(d.actionOpen);
    if (d.appear) { S.buttons[d.appear].appearance = d.val; save(); renderBtnEditors(); renderPreview(); return; }
    if (d.btnKey) { var info = actionInfo(S.buttons[d.btnKey].action); toast(BTN_NAME[d.btnKey] + ': ' + info.short + ' · botão direito para mudar'); return; }
    if (t.hasAttribute('data-copy')) return copyPrompt();
    if (t.hasAttribute('data-download')) return download();
    if (t.hasAttribute('data-reset')) {
      if (confirm('Apagar todas as escolhas e começar de novo?')) { S = defaults(); try { localStorage.removeItem(KEY); } catch (er) {} init(); }
    }
  });

  // Botão direito: abre o modal de ação (prévia, amostras e campos dos botões).
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest('input, textarea, select')) return; // mantém o menu nativo (colar etc.) nos campos
    var t = e.target.closest('[data-btn-key], [data-btnrow], [data-bcard]');
    if (!t) return;
    e.preventDefault();
    openModal(t.dataset.btnKey || t.dataset.btnrow || t.dataset.bcard);
  });

  // Navegação por teclado nas abas.
  $('.sc-tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var tabs = ['hero', 'sobre', 'rodape'], i = tabs.indexOf(S.tab);
    S.tab = tabs[(i + (e.key === 'ArrowRight' ? 1 : 2)) % 3]; save(); renderTabs();
    $('[data-tab="' + S.tab + '"]').focus();
  });

  var COLOR_PATHS = /^(hero|about|footer)\.(bg|text)$|^buttons\.\w+\.(bg|color|borderColor)$/;
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.closest('[data-modal]')) return;
    if (el.dataset.bind) {
      var path = el.dataset.bind, v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'range') v = +el.value;
      else v = el.value;
      if (el.type === 'color') v = v.toUpperCase();
      set(path, v);
      if (COLOR_PATHS.test(path)) S.colorsTouched = true;
      var out = el.parentNode.querySelector('output');
      if (out) out.textContent = /radius/.test(path) ? v + 'px' : v + 'px';
      save(); renderPreview();
      if (el.type === 'color') { var hx = $('[data-hex="' + path + '"]', el.parentNode); if (hx) hx.value = v; }
      if (/^buttons\./.test(path)) { refreshSamples(); syncWhen(); }
      if (/\.pill$|enabled$/.test(path) && S.step === 4) renderBtnEditors();
      if (/^(hero|about)\.(title|subtitle|desc)$/.test(path)) { /* frases marcadas na etapa 2 */ }
      return;
    }
    if (el.dataset.hex) {
      var val = el.value.trim(); if (val && val.charAt(0) !== '#') val = '#' + val;
      var ok = HEX.test(val); el.classList.toggle('is-invalid', !ok);
      if (ok) {
        set(el.dataset.hex, val.toUpperCase()); S.colorsTouched = true;
        var c = $('input[type="color"][data-bind="' + el.dataset.hex + '"]', el.parentNode); if (c) c.value = val.toLowerCase();
        save(); renderPreview(); refreshSamples();
      }
      return;
    }
    if (el.dataset.social) { S.footer.socials[el.dataset.social] = el.value.trim(); el.classList.toggle('is-invalid', !!el.value.trim() && !normUrl(el.value)); save(); renderPreview(); }
  });
  document.addEventListener('focusout', function (e) {
    if (e.target.dataset && e.target.dataset.hex) { e.target.value = up(get(e.target.dataset.hex)); e.target.classList.remove('is-invalid'); }
  });
  function syncWhen() { $$('[data-when]').forEach(function (el) { el.hidden = !get(el.dataset.when); }); }
  function refreshSamples() {
    $$('.sc-bcard__sample [data-btn-key]').forEach(function (b) {
      var k = b.dataset.btnKey; b.setAttribute('style', styleAttr(btnCss(S.buttons[k]))); b.textContent = S.buttons[k].text || 'Botão';
    });
    $$('.sc-bcard__sample').forEach(function (s) { s.style.background = S.hero.bg; });
  }

  function copyPrompt() {
    var ta = $('[data-prompt]');
    var done = function () { toast('Prompt copiado. Agora é só colar no ChatGPT.'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, fallback);
    else fallback();
    function fallback() { ta.focus(); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Selecione o texto e copie com Ctrl+C.'); } }
  }
  function download() {
    var blob = new Blob([$('[data-prompt]').value], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'prompt-site-' + (S.segment || 'devgenius') + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function init() {
    renderSegments(); renderSocials(); syncInputs(); renderSteps();
  }
  init();
})();
