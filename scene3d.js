/* ==========================================================================
   DevGenius — experiência 3D (Three.js, módulo ES)

   Carregado de forma assíncrona depois do conteúdo (index.html). Se o WebGL
   não existir ou falhar, o site continua inteiro com as versões em CSS/SVG.

   Cenas
   1. Hero: anel metálico torcido (geometria própria), esfera de vidro com
      núcleo luminoso, satélites em órbita e poeira de luz. Responde ao mouse,
      gira arrastando (com inércia) ou pelas setas do teclado e acompanha a rolagem.
   2. Serviços: uma apresentação 3D para cada serviço, trocada conforme o item
      ativo da lista (sites, landing pages, plataformas e automações).

   Desempenho
   - Um único laço de animação para as duas cenas; cada uma só desenha quando
     está na tela e a aba está visível.
   - Resolução limitada e ajustada sozinha se os quadros ficarem lentos.
   - Com "reduzir movimento", nada gira sozinho: só desenha ao interagir.

   Integração com script.js (eventos no document)
   - recebe: devgenius:theme, devgenius:replay, devgenius:service (detail = índice)
   - envia:  devgenius:3d-ready (detail.ok = true/false)
   ========================================================================== */
import * as T from './vendor/three.min.js';

const root = document.documentElement;
const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
const FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const LOW = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ||
  Math.min(window.screen.width, window.screen.height) < 600;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeOutBack = (t) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();
function readTheme() {
  const hex = css('--blue') || '#A6FF00';
  return { hex, color: new T.Color(hex), light: /-light$/.test(root.getAttribute('data-theme') || '') };
}

function emit(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail })); }

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

/* Utilitários de Three.js ------------------------------------------------- */
function makeRenderer(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !LOW, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  return renderer;
}

/* Estúdio fotográfico procedural para reflexos: caixas de luz brancas e
   faixas na cor de destaque. Vira um mapa de ambiente (PMREM). */
function makeEnvironment(renderer, theme) {
  const pmrem = new T.PMREMGenerator(renderer);
  const scene = new T.Scene();
  scene.background = new T.Color(theme.light ? 0x6f7774 : 0x030605);
  const trash = [];
  const panel = (w, h, color, k, x, y, z) => {
    const g = new T.PlaneGeometry(w, h);
    const m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide });
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    trash.push(g, m);
  };
  panel(12, 4, '#ffffff', 3.2, 0, 9, 1);           // caixa de luz superior
  panel(4, 12, '#ffffff', 1.8, -10, 1, 4);         // recorte à esquerda
  panel(1.6, 12, theme.color, 3.4, 10, 0, -3);     // faixa de destaque à direita
  panel(16, 2, theme.color, 1.3, 0, -8, -5);       // rebatimento colorido embaixo
  panel(6, 4, '#e8f0ec', 0.7, 3, 1, 10);           // preenchimento frontal
  panel(1.4, 1.4, '#ffffff', 9, -4, 6, 7);         // ponto de brilho
  const rt = pmrem.fromScene(scene, 0.035);
  trash.forEach((o) => o.dispose());
  pmrem.dispose();
  return rt;
}

function radialTexture(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/* Tela desenhada em canvas 2D (interfaces nos objetos 3D). */
function screenTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return {
    tex,
    redraw(theme) {
      const g = c.getContext('2d');
      g.clearRect(0, 0, w, h);
      draw(g, w, h, theme);
      tex.needsUpdate = true;
    }
  };
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function fillRR(g, x, y, w, h, r, color) { rr(g, x, y, w, h, r); g.fillStyle = color; g.fill(); }
function strokeRR(g, x, y, w, h, r, color, lw = 2) { rr(g, x, y, w, h, r); g.strokeStyle = color; g.lineWidth = lw; g.stroke(); }

/* Anel torcido: perfil superelíptico (barra de cantos suaves) percorrendo
   um círculo e girando 1,5 volta (3π) ao longo do caminho. */
function twistedBand(U, V) {
  const R = 1, b = 0.078, n = 5;
  const pos = [], nor = [], uv = [], idx = [];
  const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i <= U; i++) {
    const u = (i / U) * Math.PI * 2;
    const a = 0.3 * (1 + 0.16 * Math.sin(2 * u));
    const phi = u * 1.5;
    const cu = Math.cos(u), su = Math.sin(u), cp = Math.cos(phi), sp = Math.sin(phi);
    for (let j = 0; j <= V; j++) {
      const th = (j / V) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      const px = a * sgnPow(ct, 2 / n), py = b * sgnPow(st, 2 / n);
      let nx = sgnPow(px / a, n - 1) / a, ny = sgnPow(py / b, n - 1) / b;
      const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const qx = px * cp - py * sp, qy = px * sp + py * cp;
      const mx = nx * cp - ny * sp, my = nx * sp + ny * cp;
      pos.push(cu * (R + qx), su * (R + qx), qy);
      nor.push(cu * mx, su * mx, my);
      uv.push(i / U, j / V);
    }
  }
  for (let i = 0; i < U; i++) {
    for (let j = 0; j < V; j++) {
      const a = i * (V + 1) + j, b2 = (i + 1) * (V + 1) + j, c = b2 + 1, d = a + 1;
      idx.push(a, b2, d, b2, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  // Garante a ordem dos vértices coerente com as normais (faces para fora).
  const p = (k) => new T.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const face = new T.Vector3().crossVectors(p(idx[1]).sub(p(idx[0])), p(idx[2]).sub(p(idx[0])));
  if (face.dot(new T.Vector3(nor[idx[0] * 3], nor[idx[0] * 3 + 1], nor[idx[0] * 3 + 2])) < 0) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  }
  geo.setIndex(idx);
  return geo;
}

function orbitLine(radius, material) {
  const pts = [];
  for (let i = 0; i < 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  return new T.LineLoop(g, material);
}

/* Laço único de animação ----------------------------------------------- */
const stages = [];
let rafId = 0;
let last = 0;
function wake() {
  if (rafId) return;
  last = 0;
  rafId = requestAnimationFrame(frame);
}
function frame(now) {
  rafId = 0;
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  last = now;
  let again = false;
  for (const s of stages) {
    if (!s.alive || !s.inView || !s.tick || document.hidden) continue;
    const t0 = performance.now();
    if (s.tick(dt, now / 1000)) again = true;
    s.measure(performance.now() - t0, dt);
  }
  if (again) { rafId = requestAnimationFrame(frame); }
  else last = 0;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

/* Base comum: tamanho, resolução adaptativa, visibilidade e perda de contexto. */
function baseStage(canvas, observeEl, opts = {}) {
  const renderer = makeRenderer(canvas);
  const s = {
    renderer,
    alive: true,
    inView: false,
    dirty: true,
    dpr: Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 1.75),
    slow: 0,
    samples: 0,
    degraded: false,
    onDegrade: null,
    measure(ms, dt) {
      // Se a cena estiver lenta (abaixo de ~40 qps), reduz a resolução.
      if (RM.matches || s.degraded) return;
      s.samples++;
      if (dt > 1 / 40) s.slow++;
      if (s.samples >= 90) {
        if (s.slow > 45 && s.dpr > 1) {
          s.dpr = Math.max(1, s.dpr - 0.35);
          s.resize();
          if (s.dpr <= 1) { s.degraded = true; if (s.onDegrade) s.onDegrade(); }
        }
        s.samples = 0;
        s.slow = 0;
      }
    }
  };
  const io = new IntersectionObserver(([e]) => {
    s.inView = e.isIntersecting;
    if (s.inView) { s.dirty = true; wake(); }
  }, { rootMargin: opts.margin || '0px' });
  io.observe(observeEl);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    s.alive = false;
    if (opts.onLost) opts.onLost();
  });
  stages.push(s);
  return s;
}

/* Arrastar para girar, com inércia; teclado opcional. */
/* el recebe o toque/mouse; ui recebe as classes e o teclado (por padrão, o mesmo). */
function dragControl(el, s, { keys = false, ui = el } = {}) {
  const d = { yaw: 0, pitch: 0, vel: 0, active: false, px: 0, py: 0, moved: false };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button > 0) return;
    d.active = true; d.px = e.clientX; d.py = e.clientY; d.vel = 0;
    ui.classList.add('is-dragging');
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
    wake();
  });
  el.addEventListener('pointermove', (e) => {
    if (!d.active) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    d.px = e.clientX; d.py = e.clientY;
    d.yaw += dx * 0.01;
    d.pitch = clamp(d.pitch + dy * 0.007, -0.9, 0.9);
    d.vel = lerp(d.vel, dx * 0.01, 0.5);
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 2) { d.moved = true; ui.classList.add('was-dragged'); }
    s.dirty = true;
    wake();
  });
  const end = () => { if (!d.active) return; d.active = false; ui.classList.remove('is-dragging'); if (RM.matches) d.vel = 0; wake(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  if (keys) {
    ui.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-0.35, 0], ArrowRight: [0.35, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
      if (!step) return;
      e.preventDefault();
      ui.classList.add('was-dragged');
      d.yaw += step[0];
      d.pitch = clamp(d.pitch + step[1], -0.9, 0.9);
      s.dirty = true;
      wake();
    });
  }
  // Inércia: devolve true enquanto ainda houver movimento.
  d.step = (dt) => {
    if (d.active) return true;
    if (Math.abs(d.vel) < 0.0004) { d.vel = 0; return false; }
    d.yaw += d.vel;
    d.vel *= Math.pow(0.04, dt);
    return true;
  };
  return d;
}

/* Ponteiro global normalizado (-1..1), suavizado por cena. */
const pointer = { x: 0, y: 0 };
if (FINE) {
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    if (!RM.matches) wake();
  }, { passive: true });
}

/* 1. Hero ----------------------------------------------------------------- */
async function createHero() {
  const hero = document.querySelector('.hero');
  const visual = document.querySelector('[data-hero-visual]');
  const canvas = document.querySelector('[data-hero-canvas]');
  if (!hero || !visual || !canvas) return null;

  const s = baseStage(canvas, hero, { onLost: () => { visual.classList.add('no-webgl'); hero.classList.remove('has-3d'); } });
  const { renderer } = s;
  let theme = readTheme();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(0, 0, 10);

  let envRT = makeEnvironment(renderer, theme);
  scene.environment = envRT.texture;

  // Materiais
  const chrome = new T.MeshPhysicalMaterial({ color: 0xe3e8e5, metalness: 1, roughness: 0.13, clearcoat: 0.6, clearcoatRoughness: 0.08 });
  const satin = new T.MeshPhysicalMaterial({ color: theme.color, metalness: 0.9, roughness: 0.38, emissive: theme.color, emissiveIntensity: 0.04 });
  const glow = new T.MeshStandardMaterial({ color: 0x000000, emissive: theme.color, emissiveIntensity: 1.3, roughness: 0.5, flatShading: true });
  const useTransmission = !LOW;
  const glass = new T.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.05, ior: 1.45, thickness: 0.9,
    transmission: useTransmission ? 1 : 0, transparent: !useTransmission, opacity: useTransmission ? 1 : 0.28,
    attenuationColor: theme.color, attenuationDistance: 1.8, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1
  });
  const lineMat = new T.LineBasicMaterial({ color: theme.color, transparent: true, opacity: 0.18, depthWrite: false });
  const wireMat = new T.MeshBasicMaterial({ color: theme.color, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false });

  // Objeto central
  const rig = new T.Group();       // posição na tela, rolagem e entrada
  const spin = new T.Group();      // rotação (automática, arrastar, mouse)
  const bandPivot = new T.Group();
  rig.add(spin);
  spin.add(bandPivot);
  scene.add(rig);

  const band = new T.Mesh(twistedBand(LOW ? 220 : 400, LOW ? 28 : 40), chrome);
  bandPivot.add(band);

  const halo = new T.Mesh(new T.TorusGeometry(1.42, 0.011, 10, LOW ? 140 : 260), satin);
  halo.rotation.set(Math.PI / 2.25, 0.3, 0);
  spin.add(halo);

  const center = new T.Group();
  const sphere = new T.Mesh(new T.SphereGeometry(0.5, LOW ? 40 : 72, LOW ? 28 : 48), glass);
  const core = new T.Mesh(new T.IcosahedronGeometry(0.19, 1), glow);
  const cage = new T.Mesh(new T.IcosahedronGeometry(0.33, 1), wireMat);
  center.add(core, cage, sphere);
  rig.add(center);

  const coreLight = new T.PointLight(theme.color, 5, 4.5, 1.6);
  rig.add(coreLight);

  const glowTex = radialTexture(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);
  const aura = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: theme.color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
  aura.scale.setScalar(3.6);
  aura.position.z = -0.8;
  rig.add(aura);

  // Satélites em órbitas inclinadas
  const satGeo = new T.SphereGeometry(1, 32, 24);
  const sats = [
    { r: 1.62, speed: 0.42, tilt: [0.55, 0.15], size: 0.075, mat: chrome, phase: 0.3 },
    { r: 1.86, speed: -0.28, tilt: [-0.4, 0.7], size: 0.06, mat: glow, phase: 2.2 },
    { r: 1.24, speed: 0.7, tilt: [1.15, -0.35], size: 0.045, mat: chrome, phase: 4.1 }
  ].map((o) => {
    const orbit = new T.Group();
    orbit.rotation.set(o.tilt[0], 0, o.tilt[1]);
    const mesh = new T.Mesh(satGeo, o.mat);
    mesh.scale.setScalar(o.size);
    const line = orbitLine(o.r, lineMat);
    orbit.add(mesh, line);
    spin.add(orbit);
    return { ...o, orbit, mesh, line };
  });

  // Luzes de recorte (o ambiente faz o resto)
  const key = new T.DirectionalLight(0xffffff, 1.2);
  key.position.set(-4, 5, 6);
  const rim = new T.DirectionalLight(theme.color, 1.6);
  rim.position.set(5, -1.5, -4);
  scene.add(key, rim);

  // Poeira de luz em profundidade
  const DUST = LOW ? 380 : 900;
  const dustPos = new Float32Array(DUST * 3);
  const dustSpeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 18;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    dustPos[i * 3 + 2] = -7 + Math.random() * 9;
    dustSpeed[i] = 0.04 + Math.random() * 0.12;
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
  const dotTex = radialTexture(64, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
  const dustMat = new T.PointsMaterial({ size: 0.05, map: dotTex, color: theme.color, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
  const dust = new T.Points(dustGeo, dustMat);
  scene.add(dust);

  // Tema: cores, ambiente e mistura da poeira (aditiva no escuro, normal no claro)
  const applyTheme = () => {
    theme = readTheme();
    envRT.dispose();
    envRT = makeEnvironment(renderer, theme);
    scene.environment = envRT.texture;
    [satin.color, satin.emissive, glow.emissive, glass.attenuationColor, lineMat.color, wireMat.color, coreLight.color, rim.color, aura.material.color]
      .forEach((c) => c.copy(theme.color));
    dustMat.color.copy(theme.light ? new T.Color(0x1d2a26) : theme.color);
    dustMat.blending = theme.light ? T.NormalBlending : T.AdditiveBlending;
    dustMat.opacity = theme.light ? 0.35 : 0.55;
    dustMat.needsUpdate = true;
    aura.material.opacity = theme.light ? 0.0 : 0.5;
    lineMat.opacity = theme.light ? 0.3 : 0.18;
    chrome.color.set(theme.light ? 0xd5dbd8 : 0xe3e8e5);
    renderer.toneMappingExposure = theme.light ? 1.0 : 1.05;
    s.dirty = true;
    wake();
  };
  document.addEventListener('devgenius:theme', applyTheme);

  // Posição: o objeto fica no lugar do elemento .hero__visual (layout em CSS)
  const place = { x: 0, y: 0, s: 1, visH: 1, vx: 0, vy: 0, W: 1, H: 1 };
  s.resize = () => {
    const hr = hero.getBoundingClientRect();
    const vr = visual.getBoundingClientRect();
    const W = Math.max(1, hr.width), H = Math.max(1, hr.height);
    renderer.setPixelRatio(s.dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const visH = 2 * 10 * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    place.x = ((vr.left - hr.left + vr.width / 2) / W - 0.5) * visW;
    place.y = -((vr.top - hr.top + vr.height / 2) / H - 0.5) * visH;
    place.s = ((vr.width / W) * visW * 0.5) / 2.25;
    place.visH = visH;
    place.vx = vr.left - hr.left;
    place.vy = vr.top - hr.top;
    place.W = W;
    place.H = H;
    s.dirty = true;
    wake();
  };
  new ResizeObserver(s.resize).observe(hero);
  window.addEventListener('resize', s.resize);
  s.resize();

  s.onDegrade = () => {
    if (!glass.transmission) return;
    glass.transmission = 0;
    glass.transparent = true;
    glass.opacity = 0.28;
    glass.needsUpdate = true;
  };

  // Área de toque: um círculo do tamanho do objeto na tela. Tocando dentro dele,
  // o dedo só gira o objeto (a página não rola); fora dele, a rolagem é normal.
  let grab = visual.querySelector('[data-hero-grab]');
  if (!grab) {
    grab = document.createElement('span');
    grab.className = 'hero__grab';
    grab.setAttribute('data-hero-grab', '');
    grab.setAttribute('aria-hidden', 'true');
    visual.appendChild(grab);
  }
  const HIT_R = 1.45; // raio do anel com o halo, em unidades da cena
  const hit = { x: NaN, y: NaN, r: NaN };
  const proj = new T.Vector3();
  const updateHit = (sc) => {
    proj.copy(rig.position).project(camera);
    const cx = ((proj.x + 1) / 2) * place.W - place.vx;
    const cy = ((1 - proj.y) / 2) * place.H - place.vy;
    const dist = camera.position.distanceTo(rig.position);
    const r = ((HIT_R * sc) / (2 * dist * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))) * place.H;
    if (Math.abs(cx - hit.x) < 0.5 && Math.abs(cy - hit.y) < 0.5 && Math.abs(r - hit.r) < 0.5) return;
    hit.x = cx; hit.y = cy; hit.r = r;
    grab.style.width = grab.style.height = `${(r * 2).toFixed(1)}px`;
    grab.style.transform = `translate(${(cx - r).toFixed(1)}px, ${(cy - r).toFixed(1)}px)`;
  };
  visual.classList.add('has-grab');

  const drag = dragControl(grab, s, { keys: true, ui: visual });

  // Entrada (depois da tela de carregamento) e reabertura
  let introStart = null;
  document.addEventListener('devgenius:replay', () => { introStart = null; s.dirty = true; wake(); });
  let scrollP = 0;
  window.addEventListener('scroll', () => {
    const p = clamp(window.scrollY / Math.max(1, hero.offsetHeight), 0, 1);
    if (p !== scrollP) { scrollP = p; s.dirty = true; wake(); }
  }, { passive: true });
  new MutationObserver(() => { s.dirty = true; wake(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  let auto = 0;
  const mouse = { x: 0, y: 0 };
  let time = 0;

  s.tick = (dt, now) => {
    const reduced = RM.matches;
    const ready = root.classList.contains('is-ready');
    if (ready && introStart === null) introStart = now;
    const k = reduced ? (ready ? 1 : 0) : (introStart === null ? 0 : easeOutExpo(clamp((now - introStart) / 2.6, 0, 1)));
    const animating = !reduced;
    if (animating) { time += dt; auto = 0.38 + Math.sin(time * 0.22) * 0.6; } else auto = 0.38;

    const inertia = drag.step(dt);
    mouse.x = reduced ? 0 : damp(mouse.x, pointer.x, 2.4, dt);
    mouse.y = reduced ? 0 : damp(mouse.y, pointer.y, 2.4, dt);

    // Composição
    const sc = place.s * (0.72 + 0.28 * k) * (1 - scrollP * 0.14);
    rig.scale.setScalar(sc);
    rig.position.set(place.x, place.y - scrollP * place.visH * 0.12, 0);
    spin.rotation.set(
      0.32 + drag.pitch + mouse.y * 0.22 + scrollP * 0.7,
      auto + drag.yaw + mouse.x * 0.35 + (1 - k) * -1.4,
      -0.18
    );
    bandPivot.rotation.set((1 - k) * 1.9 + Math.sin(time * 0.35) * 0.06, 0, time * 0.14);
    halo.rotation.z = time * -0.12;
    core.rotation.set(time * 0.6, time * 0.9, 0);
    cage.rotation.set(-time * 0.25, time * 0.18, 0);
    const pulse = 1 + Math.sin(time * 2.1) * 0.06;
    core.scale.setScalar((0.4 + 0.6 * k) * pulse);
    glow.emissiveIntensity = 1.3 * (0.3 + 0.7 * k);
    coreLight.intensity = 5 * k;
    aura.scale.setScalar(3.6 * (0.6 + 0.4 * k) * pulse);

    sats.forEach((o) => {
      const a = o.phase + time * o.speed;
      const r = o.r * (0.35 + 0.65 * k);
      o.mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      o.line.scale.setScalar(0.35 + 0.65 * k);
    });

    // Poeira sobe devagar e acompanha o mouse em paralaxe
    if (animating) {
      for (let i = 0; i < DUST; i++) {
        const iy = i * 3 + 1;
        dustPos[iy] += dustSpeed[i] * dt;
        if (dustPos[iy] > 5.5) dustPos[iy] = -5.5;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    dust.position.set(-mouse.x * 0.3, mouse.y * 0.2 + scrollP * 1.2, 0);
    dustMat.opacity = (theme.light ? 0.35 : 0.55) * k;

    camera.position.set(mouse.x * 0.25, -mouse.y * 0.18, 10 + (1 - k) * 2.5);
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    updateHit(sc);
    s.dirty = false;
    const introRunning = introStart !== null && now - introStart < 2.7;
    return animating || inertia || introRunning || (!ready && !reduced);
  };

  // Compila os shaders antes de mostrar (evita travadas na entrada).
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  } catch (e) { /* segue sem pré-compilar */ }
  s.tick(1 / 60, performance.now() / 1000);
  hero.classList.add('has-3d');
  visual.classList.remove('no-webgl');
  wake();
  return s;
}

/* 2. Serviços: apresentações 3D ------------------------------------------ */
function drawSite(variant) {
  return (g, w, h, th) => {
    const ac = th.hex;
    if (variant === 0) {
      // Camada de trás: grade e colunas (estrutura)
      g.strokeStyle = 'rgba(200,255,230,.22)';
      g.lineWidth = 2;
      for (let x = 64; x < w; x += 74) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 40; y < h; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      strokeRR(g, 10, 10, w - 20, h - 20, 18, 'rgba(200,255,230,.45)', 3);
      return;
    }
    if (variant === 1) {
      // Camada do meio: blocos do layout (wireframe)
      const c = ac;
      g.globalAlpha = 0.85;
      strokeRR(g, 48, 36, w - 96, 44, 8, c, 3);
      strokeRR(g, 48, 116, 560, 250, 10, c, 3);
      strokeRR(g, 640, 116, w - 688, 250, 10, c, 3);
      for (let i = 0; i < 3; i++) strokeRR(g, 48 + i * 316, 400, 296, 190, 10, c, 3);
      g.setLineDash([10, 10]);
      g.beginPath(); g.moveTo(640, 116); g.lineTo(w - 48, 366); g.moveTo(w - 48, 116); g.lineTo(640, 366); g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      return;
    }
    // Camada da frente: o site pronto
    fillRR(g, 0, 0, w, h, 22, th.light ? '#F4F7F5' : '#06110E');
    const ink = th.light ? '#07130F' : '#FFFFFF';
    const mute = th.light ? 'rgba(7,19,15,.35)' : 'rgba(220,255,235,.28)';
    fillRR(g, 48, 40, 26, 26, 4, ac);
    for (let i = 0; i < 4; i++) fillRR(g, 560 + i * 86, 48, 62, 10, 5, mute);
    fillRR(g, w - 172, 36, 124, 36, 18, ac);
    fillRR(g, 48, 140, 500, 40, 6, ink);
    fillRR(g, 48, 194, 420, 40, 6, ink);
    fillRR(g, 48, 248, 260, 40, 6, ac);
    fillRR(g, 48, 318, 380, 12, 6, mute);
    fillRR(g, 48, 342, 320, 12, 6, mute);
    fillRR(g, 48, 386, 170, 48, 24, ac);
    strokeRR(g, 234, 386, 150, 48, 24, mute, 3);
    const grd = g.createRadialGradient(780, 250, 10, 780, 270, 170);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.25, ac); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(780, 270, 170, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) {
      strokeRR(g, 48 + i * 316, 486, 296, 110, 12, mute, 2);
      fillRR(g, 72 + i * 316, 512, 14, 14, 3, ac);
      fillRR(g, 72 + i * 316, 546, 200, 10, 5, mute);
      fillRR(g, 72 + i * 316, 566, 150, 10, 5, mute);
    }
  };
}

function drawLanding(g, w, h, th) {
  const ac = th.hex;
  fillRR(g, 0, 0, w, h, 0, '#050C0A');
  fillRR(g, 40, 48, 90, 14, 7, 'rgba(255,255,255,.75)');
  fillRR(g, w - 76, 44, 36, 22, 11, ac);
  fillRR(g, 120, 130, 272, 24, 12, 'rgba(255,255,255,.18)');
  fillRR(g, 40, 190, 432, 44, 8, '#FFFFFF');
  fillRR(g, 70, 246, 372, 44, 8, ac);
  fillRR(g, 90, 312, 332, 12, 6, 'rgba(255,255,255,.3)');
  const grd = g.createRadialGradient(256, 520, 20, 256, 540, 170);
  grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(0.3, ac); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(256, 540, 200, 130, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    strokeRR(g, 66 + i * 136, 700, 112, 96, 12, 'rgba(255,255,255,.25)', 3);
    fillRR(g, 92 + i * 136, 730, 60, 26, 6, '#FFFFFF');
    fillRR(g, 98 + i * 136, 768, 48, 8, 4, 'rgba(255,255,255,.35)');
  }
  fillRR(g, 66, 858, 380, 74, 37, ac);
  fillRR(g, 166, 888, 180, 14, 7, '#06110E');
}

function drawBoard(g, w, h, th) {
  // Placa de circuito: trilhas e ilhas de solda na cor de destaque.
  fillRR(g, 0, 0, w, h, 24, th.light ? '#0C1A15' : '#041510');
  g.strokeStyle = th.hex;
  g.globalAlpha = 0.55;
  g.lineWidth = 5;
  g.lineCap = 'round';
  const cx = w / 2, cy = h / 2;
  const traces = [
    [[cx - 90, cy - 40], [cx - 240, cy - 40], [cx - 300, cy - 110], [cx - 430, cy - 110]],
    [[cx - 90, cy + 20], [cx - 210, cy + 20], [cx - 280, cy + 120], [cx - 440, cy + 120]],
    [[cx + 90, cy - 30], [cx + 230, cy - 30], [cx + 300, cy - 140], [cx + 430, cy - 140]],
    [[cx + 90, cy + 40], [cx + 260, cy + 40], [cx + 320, cy + 130], [cx + 440, cy + 130]],
    [[cx - 30, cy - 90], [cx - 30, cy - 200], [cx - 120, cy - 240]],
    [[cx + 30, cy + 90], [cx + 30, cy + 210], [cx + 140, cy + 240]]
  ];
  traces.forEach((pts) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    const [ex, ey] = pts[pts.length - 1];
    g.beginPath(); g.arc(ex, ey, 11, 0, Math.PI * 2); g.stroke();
  });
  g.globalAlpha = 0.25;
  for (let i = 0; i < 40; i++) {
    g.fillStyle = th.hex;
    g.beginPath(); g.arc(40 + ((i * 97) % (w - 80)), 30 + ((i * 53) % (h - 60)), 4, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function drawDeck(g, w, h, th) {
  // Tampo do painel: grade fina e indicadores.
  fillRR(g, 0, 0, w, h, 26, th.light ? '#0E1A16' : '#071512');
  g.strokeStyle = 'rgba(220,255,235,.08)';
  g.lineWidth = 2;
  for (let x = 40; x < w; x += 60) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, h - 30); g.stroke(); }
  for (let y = 30; y < h; y += 60) { g.beginPath(); g.moveTo(30, y); g.lineTo(w - 30, y); g.stroke(); }
  for (let i = 0; i < 3; i++) {
    strokeRR(g, 40 + i * 150, 34, 130, 70, 10, 'rgba(220,255,235,.22)', 2);
    fillRR(g, 56 + i * 150, 52, 60, 14, 6, 'rgba(255,255,255,.8)');
    fillRR(g, 56 + i * 150, 76, 90, 8, 4, i === 1 ? th.hex : 'rgba(220,255,235,.3)');
  }
}

function createServices() {
  const frame = document.querySelector('[data-service-frame]');
  const canvas = document.querySelector('[data-service-canvas]');
  const list = document.querySelector('[data-service-list]');
  if (!frame || !canvas) return null;

  const s = baseStage(canvas, frame, { margin: '200px 0px', onLost: () => { root.classList.remove('has-services-3d'); } });
  const { renderer } = s;
  let theme = readTheme();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 4 / 3, 0.1, 50);
  camera.position.set(0, 0.55, 7.4);
  camera.lookAt(0, 0, 0);
  let envRT = makeEnvironment(renderer, theme);
  scene.environment = envRT.texture;

  const M = {
    chrome: new T.MeshPhysicalMaterial({ color: 0xe1e6e3, metalness: 1, roughness: 0.16, clearcoat: 0.5 }),
    dark: new T.MeshPhysicalMaterial({ color: 0x0d1714, metalness: 0.8, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    glass: new T.MeshPhysicalMaterial({ color: 0xdff5ea, metalness: 0, roughness: 0.12, transparent: true, opacity: 0.16, clearcoat: 1, side: T.DoubleSide, depthWrite: false }),
    accent: new T.MeshStandardMaterial({ color: theme.color, emissive: theme.color, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.1 }),
    accentMetal: new T.MeshPhysicalMaterial({ color: theme.color, metalness: 0.85, roughness: 0.25, emissive: theme.color, emissiveIntensity: 0.15 }),
    dim: new T.MeshStandardMaterial({ color: 0x1c2b26, roughness: 0.6, metalness: 0.3 })
  };
  const screenMats = [];
  const screens = [];
  const screenMat = (tex, opts = {}) => {
    const m = new T.MeshBasicMaterial({ map: tex.tex, transparent: true, toneMapped: false, depthWrite: opts.depthWrite !== false, side: T.DoubleSide });
    screenMats.push(m);
    screens.push(tex);
    return m;
  };

  const groups = [];
  const rippleMats = [];
  const disposeList = [];
  const G = (geo) => { disposeList.push(geo); return geo; };

  // 01 Sites: três camadas de vidro que se abrem (estrutura → layout → site)
  {
    const g = new T.Group();
    const layers = [];
    const variants = [0, 1, 2];
    variants.forEach((v, i) => {
      const layer = new T.Group();
      const slab = new T.Mesh(G(new T.RoundedBoxGeometry(3.2, 2, 0.06, 4, 0.06)), v === 2 ? M.dark : M.glass);
      const tex = screenTexture(1024, 640, drawSite(v));
      const face = new T.Mesh(G(new T.PlaneGeometry(3.08, 1.925)), screenMat(tex, { depthWrite: v === 2 }));
      face.position.z = 0.036;
      layer.add(slab, face);
      layer.userData.i = i;
      layers.push(layer);
      g.add(layer);
    });
    g.rotation.set(-0.14, 0.5, 0);
    g.userData.base = 0.86;
    g.userData.update = (t, k) => {
      layers.forEach((L, i) => {
        const spread = 0.15 + 0.75 * k;
        L.position.set((i - 1) * 0.38 * k, (i - 1) * -0.3 * k + Math.sin(t * 0.8 + i * 1.3) * 0.035, (i - 1) * spread);
      });
    };
    groups.push(g);
  }

  // 02 Landing pages: celular com a página, botão de ação em destaque e onda de clique
  {
    const g = new T.Group();
    const phone = new T.Group();
    const body = new T.Mesh(G(new T.RoundedBoxGeometry(1.05, 2.1, 0.1, 6, 0.14)), M.dark);
    const tex = screenTexture(512, 1024, drawLanding);
    const face = new T.Mesh(G(new T.PlaneGeometry(0.95, 1.9)), screenMat(tex));
    face.position.z = 0.052;
    phone.add(body, face);
    phone.rotation.set(0.04, 0.38, -0.04);
    const cta = new T.Mesh(G(new T.CapsuleGeometry(0.11, 0.5, 6, 16)), M.accent);
    cta.rotation.z = Math.PI / 2;
    cta.position.set(0.52, -0.52, 0.55);
    const rippleMat = new T.MeshBasicMaterial({ color: theme.color, transparent: true, depthWrite: false });
    rippleMats.push(rippleMat);
    const ripple = new T.Mesh(G(new T.TorusGeometry(0.4, 0.008, 8, 80)), rippleMat);
    ripple.position.copy(cta.position);
    const back = new T.Mesh(G(new T.TorusGeometry(1.55, 0.02, 10, 160)), M.chrome);
    back.position.z = -0.6;
    back.rotation.x = 0.2;
    const arrow = new T.Mesh(G(new T.CylinderGeometry(0, 0.07, 0.16, 3)), M.chrome);
    arrow.position.set(0.86, -0.78, 0.7);
    arrow.rotation.z = 0.6;
    g.add(back, phone, cta, ripple, arrow);
    g.userData.update = (t, k) => {
      phone.position.y = Math.sin(t * 0.9) * 0.05;
      phone.rotation.y = 0.38 + Math.sin(t * 0.4) * 0.08;
      const pulse = 1 + Math.sin(t * 4) * 0.04;
      cta.scale.setScalar(pulse * k + 0.0001);
      const r = (t * 0.6) % 1;
      ripple.scale.setScalar(0.4 + r * 1.4);
      ripple.material.opacity = (1 - r) * 0.9;
      ripple.visible = k > 0.5;
      back.rotation.z = t * 0.1;
      arrow.position.x = 0.86 + Math.sin(t * 4) * 0.02;
    };
    groups.push(g);
  }

  // 03 Plataformas: painel com gráfico de barras, medidor e linha de tendência
  {
    const g = new T.Group();
    const deckTex = screenTexture(512, 340, drawDeck);
    const deck = new T.Mesh(G(new T.RoundedBoxGeometry(3.1, 0.1, 2, 4, 0.05)), M.dark);
    const top = new T.Mesh(G(new T.PlaneGeometry(3.0, 1.92)), screenMat(deckTex));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.052;
    g.add(deck, top);
    const bars = [];
    const heights = [0.45, 0.7, 0.55, 0.95, 0.8, 1.15, 1.0];
    const barGeo = G(new T.BoxGeometry(0.16, 1, 0.16));
    heights.forEach((hgt, i) => {
      const b = new T.Mesh(barGeo, i === 5 ? M.accent : M.chrome);
      b.position.set(-1.25 + i * 0.27, 0, 0.35);
      b.userData.h = hgt;
      bars.push(b);
      g.add(b);
    });
    const gaugeBg = new T.Mesh(G(new T.TorusGeometry(0.42, 0.05, 12, 80)), M.dim);
    const gauge = new T.Mesh(G(new T.TorusGeometry(0.42, 0.055, 12, 80, Math.PI * 2 * 0.72)), M.accentMetal);
    const gaugeWrap = new T.Group();
    gaugeWrap.add(gaugeBg, gauge);
    gaugeWrap.position.set(0.95, 0.62, -0.35);
    g.add(gaugeWrap);
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-1.35, 0.25, -0.55), new T.Vector3(-0.8, 0.45, -0.55), new T.Vector3(-0.3, 0.32, -0.55),
      new T.Vector3(0.15, 0.7, -0.55), new T.Vector3(0.55, 0.62, -0.55)
    ]);
    const line = new T.Mesh(G(new T.TubeGeometry(curve, 80, 0.018, 8, false)), M.accent);
    const marker = new T.Mesh(G(new T.SphereGeometry(0.055, 20, 16)), M.chrome);
    g.add(line, marker);
    g.rotation.set(0.42, -0.42, 0);
    g.position.y = -0.35;
    g.userData.update = (t, k) => {
      bars.forEach((b, i) => {
        const hh = b.userData.h * (0.75 + 0.25 * Math.sin(t * 1.1 + i * 0.8)) * k + 0.001;
        b.scale.y = hh;
        b.position.y = 0.05 + hh / 2;
      });
      gauge.rotation.z = Math.PI / 2 - (1 - k) * 2;
      gaugeWrap.rotation.y = 0.42;
      marker.position.copy(curve.getPointAt((t * 0.15) % 1));
    };
    groups.push(g);
  }

  // 04 Automações: placa com microcontrolador ligada a sensor, nuvem e painel, com pulsos de dados
  {
    const g = new T.Group();
    const boardTex = screenTexture(1024, 640, drawBoard);
    const board = new T.Mesh(G(new T.RoundedBoxGeometry(2.6, 0.08, 1.62, 4, 0.04)), M.dark);
    const top = new T.Mesh(G(new T.PlaneGeometry(2.5, 1.56)), screenMat(boardTex));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.042;
    const chip = new T.Mesh(G(new T.RoundedBoxGeometry(0.5, 0.12, 0.5, 2, 0.02)), M.dark);
    chip.position.y = 0.1;
    const led = new T.Mesh(G(new T.SphereGeometry(0.035, 16, 12)), M.accent);
    led.position.set(0.16, 0.17, 0.16);
    const pinGeo = G(new T.BoxGeometry(0.035, 0.03, 0.1));
    for (let i = 0; i < 5; i++) {
      for (const sgn of [-1, 1]) {
        const p1 = new T.Mesh(pinGeo, M.chrome); p1.position.set(-0.18 + i * 0.09, 0.07, sgn * 0.3); g.add(p1);
        const p2 = new T.Mesh(pinGeo, M.chrome); p2.rotation.y = Math.PI / 2; p2.position.set(sgn * 0.3, 0.07, -0.18 + i * 0.09); g.add(p2);
      }
    }
    g.add(board, top, chip, led);
    // Módulos: sensor (cilindro), nuvem (esferas) e painel (tela)
    const sensor = new T.Group();
    const sBody = new T.Mesh(G(new T.CylinderGeometry(0.16, 0.16, 0.26, 32)), M.chrome);
    const sEye = new T.Mesh(G(new T.CylinderGeometry(0.1, 0.1, 0.02, 32)), M.accent);
    sEye.position.y = 0.14;
    sensor.add(sBody, sEye);
    sensor.position.set(-1.45, 0.75, 0.2);
    const cloud = new T.Group();
    [[0, 0, 0, 0.2], [0.2, -0.04, 0, 0.15], [-0.2, -0.05, 0, 0.14], [0.08, 0.1, 0, 0.14]].forEach(([x, y, z, r]) => {
      const m = new T.Mesh(G(new T.SphereGeometry(r, 24, 18)), M.chrome);
      m.position.set(x, y, z);
      cloud.add(m);
    });
    cloud.position.set(0.1, 1.25, -0.5);
    const panelG = new T.Group();
    const pBody = new T.Mesh(G(new T.RoundedBoxGeometry(0.62, 0.42, 0.05, 3, 0.03)), M.dark);
    const pScreen = new T.Mesh(G(new T.PlaneGeometry(0.54, 0.34)), M.accentMetal);
    pScreen.position.z = 0.028;
    panelG.add(pBody, pScreen);
    panelG.position.set(1.5, 0.78, 0.15);
    panelG.rotation.y = -0.5;
    g.add(sensor, cloud, panelG);
    const curves = [
      [new T.Vector3(-0.25, 0.12, 0), new T.Vector3(-0.9, 0.2, 0.1), new T.Vector3(-1.45, 0.4, 0.2), new T.Vector3(-1.45, 0.62, 0.2)],
      [new T.Vector3(0, 0.16, -0.25), new T.Vector3(0.05, 0.6, -0.4), new T.Vector3(0.1, 1.05, -0.5)],
      [new T.Vector3(0.25, 0.12, 0), new T.Vector3(0.9, 0.2, 0.1), new T.Vector3(1.4, 0.4, 0.15), new T.Vector3(1.45, 0.56, 0.15)]
    ].map((pts) => new T.CatmullRomCurve3(pts));
    const pulses = [];
    const pulseGeo = G(new T.SphereGeometry(0.04, 16, 12));
    curves.forEach((c, i) => {
      g.add(new T.Mesh(G(new T.TubeGeometry(c, 48, 0.012, 6, false)), M.dim));
      for (let j = 0; j < 2; j++) {
        const p = new T.Mesh(pulseGeo, M.accent);
        p.userData = { c, off: j * 0.5 + i * 0.17, dir: i === 1 ? -1 : 1 };
        pulses.push(p);
        g.add(p);
      }
    });
    g.rotation.set(0.5, -0.35, 0);
    g.position.y = -0.45;
    g.userData.update = (t, k) => {
      pulses.forEach((p) => {
        let u = (t * 0.35 + p.userData.off) % 1;
        if (p.userData.dir < 0) u = 1 - u;
        p.position.copy(p.userData.c.getPointAt(u));
        p.visible = k > 0.4;
      });
      led.material.emissiveIntensity = 0.9;
      led.scale.setScalar(0.8 + 0.4 * (Math.sin(t * 6) > 0 ? 1 : 0));
      sensor.position.y = 0.75 + Math.sin(t * 1.2) * 0.04;
      cloud.position.y = 1.25 + Math.sin(t * 0.9 + 1) * 0.05;
      panelG.position.y = 0.78 + Math.sin(t * 1 + 2) * 0.04;
    };
    groups.push(g);
  }

  const stage = new T.Group();
  stage.scale.setScalar(1.18);
  scene.add(stage);
  groups.forEach((g) => { g.visible = false; g.scale.setScalar(0.0001); g.userData.k = 0; stage.add(g); });

  // Sombra/brilho de contato embaixo dos objetos
  const floorTex = radialTexture(128, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
  const floorMat = new T.MeshBasicMaterial({ map: floorTex, color: theme.color, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending });
  const floor = new T.Mesh(G(new T.PlaneGeometry(5, 3)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.25;
  scene.add(floor);

  const key = new T.DirectionalLight(0xffffff, 1.3);
  key.position.set(-3, 5, 5);
  const fill = new T.PointLight(theme.color, 3, 8, 1.5);
  fill.position.set(2, -1, 2);
  scene.add(key, fill);

  const applyTheme = () => {
    theme = readTheme();
    envRT.dispose();
    envRT = makeEnvironment(renderer, theme);
    scene.environment = envRT.texture;
    [M.accent.color, M.accent.emissive, M.accentMetal.color, M.accentMetal.emissive, fill.color, ...rippleMats.map((m) => m.color)].forEach((c) => c.copy(theme.color));
    floorMat.color.copy(theme.light ? new T.Color(0x000000) : theme.color);
    floorMat.blending = theme.light ? T.NormalBlending : T.AdditiveBlending;
    floorMat.opacity = theme.light ? 0.22 : 0.28;
    floorMat.needsUpdate = true;
    screens.forEach((sc) => sc.redraw(theme));
    s.dirty = true;
    wake();
  };
  screens.forEach((sc) => sc.redraw(theme));
  document.addEventListener('devgenius:theme', applyTheme);

  s.resize = () => {
    const r = frame.getBoundingClientRect();
    const W = Math.max(1, r.width), H = Math.max(1, r.height);
    renderer.setPixelRatio(s.dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // Em telas estreitas, a câmera recua para caber o objeto inteiro.
    camera.position.z = 7.4 * clamp(1.3 / camera.aspect, 1, 1.6);
    camera.updateProjectionMatrix();
    s.dirty = true;
    wake();
  };
  new ResizeObserver(s.resize).observe(frame);
  s.resize();

  // Troca de apresentação (sai uma, entra outra)
  let active = 0;
  let target = 0;
  let switchT = 1;
  const items = list ? Array.from(list.querySelectorAll('[data-service]')) : [];
  const current = items.findIndex((el) => el.classList.contains('is-active'));
  if (current >= 0) { active = target = current; }
  groups[active].visible = true;
  groups[active].userData.k = 1;
  document.addEventListener('devgenius:service', (e) => {
    const i = Number(e.detail);
    if (!(i >= 0 && i < groups.length) || i === target) return;
    target = i;
    switchT = 0;
    s.dirty = true;
    wake();
  });

  const drag = dragControl(frame, s);
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  frame.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = frame.getBoundingClientRect();
    tilt.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    tilt.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    wake();
  });
  frame.addEventListener('pointerleave', () => { tilt.tx = 0; tilt.ty = 0; wake(); });

  let time = 0;
  s.tick = (dt) => {
    const reduced = RM.matches;
    if (!reduced) time += dt;
    const inertia = drag.step(dt);
    // Transição: 0..0.5 sai a atual, 0.5..1 entra a nova
    let switching = false;
    if (switchT < 1) {
      switchT = reduced ? 1 : Math.min(1, switchT + dt / 0.9);
      switching = switchT < 1;
      if (switchT >= 0.5 && active !== target) {
        groups[active].visible = false;
        active = target;
        groups[active].visible = true;
      }
    }
    groups.forEach((g, i) => {
      if (!g.visible) return;
      let k;
      if (switchT >= 1) k = 1;
      else if (i === active && active === target && switchT >= 0.5) k = easeOutBack(clamp((switchT - 0.5) / 0.5, 0, 1));
      else k = 1 - easeInOut(clamp(switchT / 0.5, 0, 1));
      g.userData.k = k;
      g.scale.setScalar(Math.max(0.0001, k) * (g.userData.base || 1));
      g.position.x = 0;
      g.userData.update(time, clamp(k, 0, 1));
    });
    tilt.x = damp(tilt.x, reduced ? 0 : tilt.tx, 4, dt);
    tilt.y = damp(tilt.y, reduced ? 0 : tilt.ty, 4, dt);
    const spinY = (1 - (switchT < 1 ? easeInOut(switchT) : 1)) * 0.9;
    stage.rotation.set(tilt.y * 0.18 + drag.pitch * 0.6, drag.yaw + tilt.x * 0.35 + Math.sin(time * 0.3) * 0.12 + spinY, 0);
    renderer.render(scene, camera);
    s.dirty = false;
    const settling = Math.abs(tilt.x - tilt.tx) > 0.002 || Math.abs(tilt.y - tilt.ty) > 0.002;
    return !reduced || inertia || switching || settling;
  };

  s.onDegrade = () => {};
  frame.classList.add('is-3d');
  root.classList.add('has-services-3d');
  s.tick(1 / 60);
  return s;
}

/* Inicialização ---------------------------------------------------------- */
async function start() {
  if (!webglAvailable()) {
    document.querySelector('[data-hero-visual]')?.classList.add('no-webgl');
    emit('devgenius:3d-ready', { ok: false });
    return;
  }
  let ok = false;
  try {
    ok = !!(await createHero());
  } catch (e) {
    document.querySelector('[data-hero-visual]')?.classList.add('no-webgl');
  }
  root.dataset.three = ok ? 'ready' : 'off';
  emit('devgenius:3d-ready', { ok });

  // A cena dos serviços só é criada quando a seção se aproxima da tela.
  const section = document.querySelector('#servicos');
  if (!section) return;
  const lazy = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    lazy.disconnect();
    try { createServices(); } catch (e) { root.classList.remove('has-services-3d'); }
  }, { rootMargin: '900px 0px' });
  lazy.observe(section);
}

start();
