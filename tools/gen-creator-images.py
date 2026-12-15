"""Gera as 14 ilustrações originais do Site Creator (2 por segmento).
Vetor puro, sem texto, sem marca d'água. Rodar: python3 tools/gen-creator-images.py"""
import math, os, random
ROOT = os.path.join(os.path.dirname(__file__), '..', 'site-creator', 'assets', 'images')
W, H = 1600, 1000

def svg(body, defs=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img">'
            f'<defs>{defs}</defs>{body}</svg>')

def lg(id_, stops, x1=0, y1=0, x2=0, y2=1):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity=\"{a}\"" if a is not None else ""}/>' for o, c, a in stops)
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'

def rg(id_, stops, cx=.5, cy=.5, r=.5):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"{f" stop-opacity=\"{a}\"" if a is not None else ""}/>' for o, c, a in stops)
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'

BLUR = lambda id_, d: f'<filter id="{id_}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{d}"/></filter>'
GRAIN = ('<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/>'
         '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .05 0"/></filter>')
grain = f'<rect width="{W}" height="{H}" filter="url(#grain)"/>'

def save(seg, n, content):
    d = os.path.join(ROOT, seg); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, f'imagem-{n}.svg'), 'w') as f: f.write(content)

# ---------- TECNOLOGIA ----------
def iso_cube(cx, cy, s, top, left, right, op=1):
    h = s * .58
    t = f'{cx},{cy-h} {cx+s},{cy} {cx},{cy+h} {cx-s},{cy}'
    l = f'{cx-s},{cy} {cx},{cy+h} {cx},{cy+h+s*1.15} {cx-s},{cy+s*1.15}'
    r = f'{cx+s},{cy} {cx},{cy+h} {cx},{cy+h+s*1.15} {cx+s},{cy+s*1.15}'
    return f'<g opacity="{op}"><polygon points="{l}" fill="{left}"/><polygon points="{r}" fill="{right}"/><polygon points="{t}" fill="{top}"/></g>'

def tec1():
    random.seed(1)
    defs = lg('bg', [(0, '#050A18', None), (1, '#0A1636', None)]) + rg('glow', [(0, '#2F7BFF', .55), (1, '#2F7BFF', 0)]) + BLUR('b', 30) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/><ellipse cx="1050" cy="520" rx="620" ry="420" fill="url(#glow)"/>'
    # grade isométrica no chão
    for i in range(-14, 15):
        b += f'<line x1="{1000+i*70}" y1="1000" x2="{1000+i*70-700}" y2="600" stroke="#2F7BFF" stroke-opacity=".10"/>'
        b += f'<line x1="{1000+i*70}" y1="1000" x2="{1000+i*70+700}" y2="600" stroke="#2F7BFF" stroke-opacity=".10"/>'
    cubes = [(1050, 430, 120), (870, 560, 80), (1240, 590, 90), (1060, 700, 60), (740, 420, 46), (1370, 430, 54), (930, 300, 38)]
    for cx, cy, s in sorted(cubes, key=lambda c: c[1]):
        b += iso_cube(cx, cy, s, '#5EA0FF', '#1B3F8F', '#2A5BC4')
        b += f'<polygon points="{cx},{cy-s*.58} {cx+s},{cy} {cx},{cy+s*.58} {cx-s},{cy}" fill="none" stroke="#A9CCFF" stroke-opacity=".7" stroke-width="2"/>'
    # linhas de conexão e nós
    pts = [(c[0], c[1] - c[2] * .58) for c in cubes]
    for a in range(len(pts)):
        for c in range(a + 1, len(pts)):
            if math.dist(pts[a], pts[c]) < 420:
                b += f'<line x1="{pts[a][0]}" y1="{pts[a][1]}" x2="{pts[c][0]}" y2="{pts[c][1]}" stroke="#7FB4FF" stroke-opacity=".35" stroke-dasharray="4 8"/>'
    for x, y in pts:
        b += f'<circle cx="{x}" cy="{y}" r="16" fill="#2F7BFF" filter="url(#b)"/><circle cx="{x}" cy="{y}" r="5" fill="#DDEBFF"/>'
    for _ in range(70):
        x, y = random.uniform(0, W), random.uniform(0, H * .7)
        b += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{random.uniform(.8,2.4):.1f}" fill="#BFD7FF" opacity="{random.uniform(.2,.7):.2f}"/>'
    return svg(b + grain, defs)

def tec2():
    defs = lg('bg', [(0, '#EEF3FA', None), (1, '#D9E3F2', None)]) + lg('scr', [(0, '#0E1B33', None), (1, '#13284D', None)]) + lg('desk', [(0, '#C9D4E5', None), (1, '#B3C1D8', None)]) + BLUR('s', 22) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    b += '<rect x="0" y="760" width="1600" height="240" fill="url(#desk)"/>'
    # janela com luz
    b += '<rect x="110" y="120" width="360" height="480" rx="14" fill="#FFFFFF" opacity=".75"/><line x1="290" y1="120" x2="290" y2="600" stroke="#D3DCEB" stroke-width="6"/><line x1="110" y1="360" x2="470" y2="360" stroke="#D3DCEB" stroke-width="6"/>'
    # monitor
    b += '<ellipse cx="900" cy="770" rx="420" ry="26" fill="#000" opacity=".18" filter="url(#s)"/>'
    b += '<rect x="560" y="200" width="680" height="430" rx="22" fill="#1D2A40"/><rect x="580" y="220" width="640" height="390" rx="10" fill="url(#scr)"/>'
    b += '<rect x="870" y="630" width="60" height="110" fill="#9DAAC0"/><rect x="780" y="738" width="240" height="18" rx="9" fill="#8E9BB2"/>'
    # "código" abstrato (barras, sem texto)
    import random as R; R.seed(7)
    y = 255; cols = ['#4C8DFF', '#7CE0C3', '#C7D6F2', '#FFB86B', '#C7D6F2']
    for i in range(12):
        x = 610 + (i % 4 in (1, 2)) * 30 + (i % 5 == 3) * 60
        for j in range(R.randint(1, 3)):
            w = R.randint(40, 150); b += f'<rect x="{x}" y="{y}" width="{w}" height="12" rx="6" fill="{cols[(i+j)%5]}" opacity=".85"/>'; x += w + 14
        y += 28
    # painel lateral (gráfico)
    b += '<rect x="1000" y="250" width="190" height="150" rx="10" fill="#1A3360"/>'
    for i, h in enumerate([50, 80, 64, 110, 92]):
        b += f'<rect x="{1018+i*34}" y="{385-h}" width="20" height="{h}" rx="4" fill="#4C8DFF" opacity="{.5+i*.1:.1f}"/>'
    b += '<circle cx="1095" cy="500" r="62" fill="none" stroke="#1A3360" stroke-width="20"/><circle cx="1095" cy="500" r="62" fill="none" stroke="#7CE0C3" stroke-width="20" stroke-dasharray="250 400" transform="rotate(-90 1095 500)"/>'
    # teclado, caneca, planta
    b += '<rect x="680" y="800" width="420" height="70" rx="12" fill="#E8EDF5" stroke="#C3CEDF"/>'
    for r in range(3):
        for c in range(14):
            b += f'<rect x="{695+c*29}" y="{810+r*19}" width="23" height="13" rx="3" fill="#D3DBE8"/>'
    b += '<rect x="1180" y="800" width="140" height="80" rx="40" fill="#E8EDF5" stroke="#C3CEDF"/>'
    b += '<path d="M1380 760 h80 l-12 120 h-56 z" fill="#FFFFFF" stroke="#C3CEDF"/><path d="M1460 785 q36 0 30 34 q-5 24 -36 22" fill="none" stroke="#C3CEDF" stroke-width="10"/>'
    b += '<path d="M260 880 h110 l-14 90 h-82z" fill="#3E5C8A"/>'
    for a in range(-60, 61, 24):
        rad = math.radians(a - 90); b += f'<path d="M315 880 Q{315+math.cos(rad)*60:.0f} {880+math.sin(rad)*120:.0f} {315+math.cos(rad)*150:.0f} {880+math.sin(rad)*230:.0f}" stroke="#3FA77A" stroke-width="16" fill="none" stroke-linecap="round"/>'
    return svg(b + grain, defs)

# ---------- ACADEMIA ----------
def dumbbell(x, y, L, r, col, hi, ang=0):
    g = f'<g transform="rotate({ang} {x} {y})">'
    g += f'<rect x="{x-L/2}" y="{y-r*.18}" width="{L}" height="{r*.36}" rx="{r*.18}" fill="{hi}"/>'
    for s in (-1, 1):
        for k, (w, h) in enumerate([(r*.55, r*2.1), (r*.45, r*1.7)]):
            px = x + s * (L/2 - r*.55 - k*r*.5) - w/2
            g += f'<rect x="{px:.0f}" y="{y-h/2:.0f}" width="{w:.0f}" height="{h:.0f}" rx="{r*.12:.0f}" fill="{col}"/>'
            g += f'<rect x="{px:.0f}" y="{y-h/2:.0f}" width="{w*.3:.0f}" height="{h:.0f}" rx="{r*.12:.0f}" fill="{hi}" opacity=".35"/>'
    return g + '</g>'

def aca1():
    defs = rg('g', [(0, '#E4162B', .65), (1, '#E4162B', 0)], .62, .45, .6) + lg('fl', [(0, '#151515', None), (1, '#050505', None)]) + BLUR('b', 40) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="#0A0A0A"/><rect width="{W}" height="{H}" fill="url(#g)"/>'
    b += '<rect y="760" width="1600" height="240" fill="url(#fl)"/>'
    for i in range(9):  # listras de velocidade
        b += f'<rect x="{-200+i*60}" y="{200+i*55}" width="{900-i*40}" height="10" rx="5" fill="#E4162B" opacity="{.08+i*.04:.2f}" transform="skewX(-25)"/>'
    # barra olímpica com anilhas
    b += '<ellipse cx="1000" cy="800" rx="560" ry="30" fill="#000" opacity=".6" filter="url(#b)"/>'
    b += '<rect x="420" y="535" width="1160" height="22" rx="11" fill="#C8C8C8"/><rect x="420" y="535" width="1160" height="7" rx="3" fill="#FFF" opacity=".5"/>'
    for cx in (600, 1400):
        for k, (r, c) in enumerate([(230, '#1C1C1C'), (200, '#E4162B'), (150, '#151515'), (40, '#9A9A9A')]):
            off = -40 if cx == 600 else 40
            b += f'<ellipse cx="{cx+off*(k>0)*.2:.0f}" cy="546" rx="{r*.28:.0f}" ry="{r:.0f}" fill="{c}"/>'
        b += f'<ellipse cx="{cx}" cy="546" rx="{230*.28:.0f}" ry="230" fill="none" stroke="#333" stroke-width="4"/>'
    b += dumbbell(330, 820, 260, 55, '#1C1C1C', '#9A9A9A', -8)
    return svg(b + grain, defs)

def aca2():
    defs = lg('bg', [(0, '#0B0F0C', None), (1, '#111A14', None)]) + rg('g', [(0, '#22C55E', .45), (1, '#22C55E', 0)], .35, .5, .5) + BLUR('b', 30) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#g)"/>'
    # parede de tijolos sutil
    for r in range(12):
        for c in range(18):
            b += f'<rect x="{c*96 - (r%2)*48}" y="{r*52}" width="92" height="48" fill="#fff" opacity=".018"/>'
    b += '<rect y="780" width="1600" height="220" fill="#0A0D0B"/>'
    # kettlebells
    def kb(x, y, s, col):
        return (f'<ellipse cx="{x}" cy="{y+s*1.05}" rx="{s*1.2}" ry="{s*.18}" fill="#000" opacity=".6" filter="url(#b)"/>'
                f'<path d="M{x-s*.55} {y-s*.55} Q{x-s*.6} {y-s*1.35} {x} {y-s*1.35} Q{x+s*.6} {y-s*1.35} {x+s*.55} {y-s*.55}" fill="none" stroke="{col}" stroke-width="{s*.28}"/>'
                f'<circle cx="{x}" cy="{y+s*.15}" r="{s}" fill="{col}"/><ellipse cx="{x-s*.35}" cy="{y-s*.2}" rx="{s*.25}" ry="{s*.45}" fill="#fff" opacity=".12"/>')
    b += kb(560, 620, 150, '#1B1F1C') + kb(860, 690, 100, '#22C55E') + kb(1060, 710, 80, '#1B1F1C')
    # corda de pular / anilhas encostadas
    b += '<path d="M1180 780 C1250 400, 1500 420, 1450 780" fill="none" stroke="#22C55E" stroke-width="10" stroke-linecap="round"/>'
    b += '<rect x="1165" y="760" width="30" height="40" rx="8" fill="#2E3430"/><rect x="1435" y="760" width="30" height="40" rx="8" fill="#2E3430"/>'
    for i, r in enumerate([170, 140]):
        b += f'<circle cx="{230+i*40}" cy="{780-r}" r="{r}" fill="#161A17" stroke="#2A302C" stroke-width="6"/><circle cx="{230+i*40}" cy="{780-r}" r="26" fill="#0A0D0B"/>'
    return svg(b + grain, defs)

# ---------- CLÍNICA ----------
def cli1():
    defs = lg('bg', [(0, '#F4F9FF', None), (1, '#DCEBFA', None)]) + rg('g', [(0, '#9CCBF5', .6), (1, '#9CCBF5', 0)], .65, .45, .5) + BLUR('b', 24) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#g)"/>'
    # cruz médica suave em vidro
    b += '<g transform="translate(1060 470)"><rect x="-80" y="-230" width="160" height="460" rx="40" fill="#FFFFFF" opacity=".85"/><rect x="-230" y="-80" width="460" height="160" rx="40" fill="#FFFFFF" opacity=".85"/>'
    b += '<rect x="-60" y="-210" width="120" height="420" rx="30" fill="#5FA8EE" opacity=".9"/><rect x="-210" y="-60" width="420" height="120" rx="30" fill="#5FA8EE" opacity=".9"/></g>'
    # estetoscópio
    b += '<path d="M330 260 C330 520, 560 560, 600 560 C690 560, 720 470, 720 400" fill="none" stroke="#2D4E73" stroke-width="18" stroke-linecap="round"/>'
    b += '<path d="M460 260 C460 420, 520 470, 560 480" fill="none" stroke="#2D4E73" stroke-width="18" stroke-linecap="round"/>'
    b += '<path d="M600 560 C600 700, 520 800, 420 800" fill="none" stroke="#2D4E73" stroke-width="18" stroke-linecap="round"/>'
    b += '<circle cx="380" cy="800" r="60" fill="#C9D8E8" stroke="#2D4E73" stroke-width="14"/><circle cx="380" cy="800" r="30" fill="#E8F1FA"/>'
    b += '<circle cx="330" cy="250" r="16" fill="#2D4E73"/><circle cx="460" cy="250" r="16" fill="#2D4E73"/>'
    # círculos de pulso
    for i, r in enumerate([300, 360, 420]):
        b += f'<circle cx="1060" cy="470" r="{r}" fill="none" stroke="#5FA8EE" stroke-opacity="{.25-i*.07:.2f}" stroke-width="3"/>'
    b += '<polyline points="800,880 900,880 930,830 960,930 990,860 1010,880 1300,880" fill="none" stroke="#5FA8EE" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>'
    return svg(b + grain, defs)

def cli2():
    defs = lg('wall', [(0, '#F5EFE6', None), (1, '#EADFCF', None)]) + lg('win', [(0, '#DDEEFF', None), (1, '#F8FBFF', None)]) + BLUR('b', 20) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#wall)"/><rect y="770" width="1600" height="230" fill="#D9CBB6"/>'
    # janela ampla
    b += '<rect x="820" y="120" width="620" height="520" rx="8" fill="url(#win)" stroke="#CDBFAA" stroke-width="10"/><line x1="1130" y1="120" x2="1130" y2="640" stroke="#CDBFAA" stroke-width="8"/>'
    b += '<path d="M820 560 Q980 470 1130 540 T1440 500 V640 H820Z" fill="#BFD9C3" opacity=".7"/>'
    # poltronas
    def chair(x, c):
        return (f'<ellipse cx="{x+120}" cy="790" rx="150" ry="16" fill="#000" opacity=".15" filter="url(#b)"/>'
                f'<rect x="{x}" y="560" width="240" height="190" rx="40" fill="{c}"/><rect x="{x+20}" y="660" width="200" height="80" rx="26" fill="#fff" opacity=".18"/>'
                f'<rect x="{x+20}" y="750" width="14" height="40" fill="#A08B6E"/><rect x="{x+206}" y="750" width="14" height="40" fill="#A08B6E"/>')
    b += chair(160, '#8FB3D9') + chair(450, '#C9A86A')
    # luminária e quadro (abstrato)
    b += '<rect x="230" y="200" width="380" height="250" rx="6" fill="#FFFDF8" stroke="#CDBFAA" stroke-width="8"/><circle cx="360" cy="320" r="60" fill="#C9A86A" opacity=".6"/><path d="M250 430 Q380 330 590 420" fill="none" stroke="#8FB3D9" stroke-width="16"/>'
    # planta
    b += '<path d="M1470 770 h110 l-16 -120 h-78z" fill="#B59B78"/>'
    for a in range(-70, 71, 20):
        rad = math.radians(a - 90)
        b += f'<path d="M1525 650 Q{1525+math.cos(rad)*80:.0f} {650+math.sin(rad)*140:.0f} {1525+math.cos(rad)*170:.0f} {650+math.sin(rad)*260:.0f}" stroke="#7FA88A" stroke-width="18" fill="none" stroke-linecap="round"/>'
    return svg(b + grain, defs)

# ---------- RESTAURANTE ----------
def res1():
    random.seed(3)
    defs = rg('t', [(0, '#2A221B', None), (1, '#0D0B09', None)], .5, .5, .8) + rg('p', [(0, '#FFFFFF', None), (.8, '#EDE7DC', None), (1, '#CFC6B6', None)]) + BLUR('b', 26) + BLUR('s', 6) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#t)"/>'
    for i in range(14):  # veios da madeira
        b += f'<path d="M0 {i*75+20} Q400 {i*75+random.randint(-30,30)} 800 {i*75+15} T1600 {i*75+random.randint(-20,20)}" stroke="#3A2E24" stroke-opacity=".5" fill="none" stroke-width="3"/>'
    b += '<circle cx="820" cy="520" r="350" fill="#000" opacity=".55" filter="url(#b)"/><circle cx="800" cy="500" r="340" fill="url(#p)"/><circle cx="800" cy="500" r="250" fill="#F7F3EC"/>'
    # prato: proteína, folhas, molho
    b += '<path d="M690 470 q110 -90 230 -10 q40 60 -20 110 q-120 70 -210 -20 q-30 -40 0 -80z" fill="#7A3E22"/><path d="M720 470 q90 -60 180 -5" stroke="#B9683C" stroke-width="10" fill="none" opacity=".8"/>'
    for i in range(6):
        b += f'<path d="M{620+i*25} 600 q{30} -40 {60} 0 q-30 30 -60 0z" fill="#4E8A3A" opacity=".9" transform="rotate({i*18-40} {650+i*25} 600)"/>'
    for i in range(14):
        a = i / 14 * 6.28; b += f'<circle cx="{800+math.cos(a)*200:.0f}" cy="{500+math.sin(a)*200:.0f}" r="{random.randint(5,10)}" fill="#C79A2E" opacity=".85"/>'
    b += '<circle cx="930" cy="610" r="34" fill="#E8C45A"/><circle cx="660" cy="420" r="16" fill="#B23A2E"/><circle cx="690" cy="395" r="12" fill="#B23A2E"/>'
    # talheres dourados
    b += '<rect x="380" y="250" width="22" height="520" rx="11" fill="#C9A24A"/><rect x="368" y="250" width="46" height="120" rx="14" fill="#D9B35E"/>'
    b += '<rect x="1210" y="250" width="22" height="520" rx="11" fill="#C9A24A"/><path d="M1200 250 v110 q20 30 42 0 v-110" fill="none" stroke="#D9B35E" stroke-width="10"/>'
    b += '<circle cx="1380" cy="170" r="90" fill="#6B1E2A" opacity=".85" filter="url(#s)"/>'
    return svg(b + grain, defs)

def res2():
    defs = lg('bg', [(0, '#3B2A20', None), (1, '#1E1510', None)]) + rg('l', [(0, '#FFC27A', .55), (1, '#FFC27A', 0)], .3, .25, .5) + lg('gl', [(0, '#FFFFFF', .35), (1, '#FFFFFF', .05)]) + BLUR('b', 24) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/><rect width="{W}" height="{H}" fill="url(#l)"/>'
    # pendentes
    for x in (360, 700, 1040):
        b += f'<line x1="{x}" y1="0" x2="{x}" y2="190" stroke="#1A120D" stroke-width="4"/><path d="M{x-70} 260 q70 -90 140 0z" fill="#C46A2F"/><ellipse cx="{x}" cy="262" rx="40" ry="10" fill="#FFE2B0"/>'
    b += '<rect y="700" width="1600" height="300" fill="#6E4A33"/><rect y="700" width="1600" height="16" fill="#8A6045"/>'
    # taça e garrafa
    b += '<path d="M1080 420 q0 160 90 170 q90 -10 90 -170z" fill="url(#gl)" stroke="#E9D9C2" stroke-width="3"/><path d="M1086 500 q0 82 84 90 q84 -8 84 -90z" fill="#7A1F2B"/><rect x="1166" y="590" width="8" height="100" fill="#E9D9C2"/><ellipse cx="1170" cy="700" rx="60" ry="10" fill="#E9D9C2"/>'
    b += '<rect x="1320" y="380" width="96" height="320" rx="30" fill="#1F3B2A"/><rect x="1348" y="290" width="40" height="110" rx="10" fill="#1F3B2A"/><rect x="1330" y="500" width="76" height="110" rx="6" fill="#E9D9C2" opacity=".9"/>'
    # tábua com pão e ervas
    b += '<ellipse cx="560" cy="720" rx="380" ry="40" fill="#000" opacity=".35" filter="url(#b)"/><rect x="200" y="640" width="700" height="60" rx="30" fill="#A8774F"/><circle cx="930" cy="670" r="22" fill="none" stroke="#A8774F" stroke-width="12"/>'
    b += '<path d="M300 650 q160 -150 340 0z" fill="#C98B48"/><path d="M360 610 l40 -20 M440 590 l40 -14 M520 594 l40 6" stroke="#8E5A2A" stroke-width="8" stroke-linecap="round"/>'
    b += '<circle cx="740" cy="630" r="44" fill="#D94A2F"/><circle cx="800" cy="640" r="34" fill="#E86A3B"/><path d="M700 610 q30 -50 70 -20" stroke="#4E7A3A" stroke-width="10" fill="none"/>'
    return svg(b + grain, defs)

# ---------- IMOBILIÁRIA ----------
def imo1():
    defs = lg('sky', [(0, '#0E1424', None), (.6, '#3B3550', None), (1, '#C98E5A', None)]) + lg('gold', [(0, '#F3D28A', None), (1, '#C9973F', None)]) + BLUR('b', 30) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    b += '<rect y="780" width="1600" height="220" fill="#0B0D12"/><rect x="0" y="830" width="1600" height="60" fill="#1D3B4E" opacity=".9"/>'  # piscina
    # casa moderna em balanço
    b += '<rect x="360" y="520" width="900" height="260" fill="#16181E"/><rect x="300" y="500" width="1020" height="26" fill="#E8E2D6"/>'
    b += '<rect x="560" y="330" width="700" height="190" fill="#1B1E25"/><rect x="520" y="312" width="780" height="22" fill="#E8E2D6"/>'
    for i in range(6):  # janelas iluminadas
        b += f'<rect x="{400+i*140}" y="560" width="110" height="200" fill="url(#gold)" opacity="{.75 if i%3 else .95}"/>'
    for i in range(4):
        b += f'<rect x="{600+i*160}" y="365" width="120" height="130" fill="url(#gold)" opacity=".8"/>'
    b += '<rect x="1000" y="560" width="12" height="200" fill="#16181E"/>'
    b += '<rect x="0" y="830" width="1600" height="60" fill="url(#gold)" opacity=".12"/>'
    # palmeira/árvore e reflexo
    b += '<rect x="1420" y="520" width="16" height="260" fill="#0B0D12"/><circle cx="1428" cy="500" r="80" fill="#0E1410"/>'
    b += '<rect x="160" y="600" width="12" height="180" fill="#0B0D12"/><circle cx="166" cy="580" r="60" fill="#0E1410"/>'
    b += '<circle cx="1260" cy="180" r="40" fill="#F3D28A" opacity=".5" filter="url(#b)"/>'
    return svg(b + grain, defs)

def imo2():
    random.seed(9)
    defs = lg('sky', [(0, '#E8F0FA', None), (1, '#FFFFFF', None)]) + lg('t1', [(0, '#1E3A66', None), (1, '#132744', None)]) + lg('t2', [(0, '#3A6AA8', None), (1, '#2A4F82', None)]) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    b += '<circle cx="1250" cy="230" r="120" fill="#FFFFFF"/>'
    towers = [(140, 420, 170, 't2'), (330, 260, 210, 't1'), (560, 380, 160, 't2'), (740, 160, 240, 't1'), (1000, 320, 180, 't2'), (1200, 220, 200, 't1'), (1420, 400, 180, 't2')]
    for x, top, w, g in towers:
        b += f'<rect x="{x}" y="{top}" width="{w}" height="{1000-top}" fill="url(#{g})"/>'
        b += f'<rect x="{x}" y="{top}" width="{w*.18:.0f}" height="{1000-top}" fill="#FFFFFF" opacity=".08"/>'
        for r in range(int((1000 - top - 60) / 44)):
            for c in range(int((w - 30) / 36)):
                if random.random() < .82:
                    b += f'<rect x="{x+18+c*36}" y="{top+30+r*44}" width="22" height="26" fill="#BFD6F2" opacity="{random.choice([.35,.5,.7])}"/>'
    b += '<rect y="930" width="1600" height="70" fill="#0F1E36"/>'
    return svg(b + grain, defs)

# ---------- BARBEARIA ----------
def bar1():
    defs = rg('g', [(0, '#3A2A16', None), (1, '#0A0806', None)], .5, .45, .75) + lg('gold', [(0, '#F1D08A', None), (1, '#B8862F', None)]) + lg('blade', [(0, '#F4F4F4', None), (1, '#9DA3AA', None)]) + BLUR('b', 22) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#g)"/>'
    # moldura vintage
    b += '<rect x="60" y="60" width="1480" height="880" fill="none" stroke="url(#gold)" stroke-width="4" opacity=".6"/><rect x="84" y="84" width="1432" height="832" fill="none" stroke="url(#gold)" stroke-width="1.5" opacity=".5"/>'
    # poste de barbeiro
    b += '<rect x="250" y="190" width="150" height="40" rx="12" fill="url(#gold)"/><rect x="250" y="770" width="150" height="40" rx="12" fill="url(#gold)"/>'
    b += '<clipPath id="pole"><rect x="270" y="230" width="110" height="540" rx="50"/></clipPath><g clip-path="url(#pole)"><rect x="270" y="230" width="110" height="540" fill="#F4EFE6"/>'
    for i in range(-4, 14):
        b += f'<path d="M260 {230+i*60} l130 -90 v34 l-130 90z" fill="{"#B3202A" if i%2 else "#1F3F8A"}"/>'
    b += '<rect x="270" y="230" width="30" height="540" fill="#fff" opacity=".35"/></g>'
    # tesoura e navalha
    b += '<g transform="translate(900 520) rotate(-28)"><path d="M0 -14 L420 -4 L420 4 L0 14z" fill="url(#blade)"/><path d="M0 -14 L420 -4 L420 4 L0 14z" fill="url(#blade)" transform="rotate(16)"/>'
    b += '<circle cx="-70" cy="-30" r="52" fill="none" stroke="url(#gold)" stroke-width="20"/><circle cx="-50" cy="60" r="52" fill="none" stroke="url(#gold)" stroke-width="20" /><circle cx="0" cy="0" r="12" fill="#B8862F"/></g>'
    b += '<g transform="translate(860 780) rotate(8)"><rect x="0" y="-18" width="300" height="36" rx="8" fill="#2A1C10"/><rect x="40" y="-14" width="10" height="28" fill="url(#gold)"/><rect x="250" y="-14" width="10" height="28" fill="url(#gold)"/>'
    b += '<path d="M300 -14 H560 q20 0 20 14 H300z" fill="url(#blade)"/></g>'
    b += '<path d="M1380 260 q-40 120 0 240 q40 -120 0 -240z" fill="url(#gold)" opacity=".7"/>'
    return svg(b + grain, defs)

def bar2():
    defs = lg('wall', [(0, '#1A1B1D', None), (1, '#0E0F10', None)]) + lg('mir', [(0, '#3A4048', None), (1, '#1C2026', None)]) + lg('leather', [(0, '#5B3A26', None), (1, '#3A2416', None)]) + BLUR('b', 26) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#wall)"/><rect y="800" width="1600" height="200" fill="#121212"/>'
    for i in range(9):  # piso xadrez
        for j in range(4):
            if (i + j) % 2: b += f'<rect x="{i*180}" y="{800+j*50}" width="180" height="50" fill="#2A2A2A"/>'
    # espelho redondo e lâmpadas
    b += '<circle cx="800" cy="330" r="230" fill="#8C6A3C"/><circle cx="800" cy="330" r="210" fill="url(#mir)"/><path d="M660 220 l120 -80 M690 280 l170 -120" stroke="#fff" stroke-opacity=".18" stroke-width="16" stroke-linecap="round"/>'
    for a in range(0, 360, 30):
        r = math.radians(a); b += f'<circle cx="{800+math.cos(r)*262:.0f}" cy="{330+math.sin(r)*262:.0f}" r="12" fill="#FFE7B0"/>'
    # cadeira de barbeiro
    b += '<ellipse cx="800" cy="900" rx="260" ry="26" fill="#000" opacity=".6" filter="url(#b)"/>'
    b += '<rect x="690" y="470" width="220" height="250" rx="40" fill="url(#leather)"/><rect x="740" y="430" width="120" height="60" rx="20" fill="url(#leather)"/>'
    b += '<rect x="640" y="690" width="320" height="80" rx="30" fill="url(#leather)"/><rect x="620" y="640" width="60" height="30" rx="12" fill="#C0C4C8"/><rect x="920" y="640" width="60" height="30" rx="12" fill="#C0C4C8"/>'
    b += '<rect x="785" y="770" width="30" height="100" fill="#C0C4C8"/><ellipse cx="800" cy="885" rx="120" ry="18" fill="#C0C4C8"/>'
    b += '<rect x="720" y="770" width="160" height="16" rx="8" fill="#9DA3AA"/>'
    # prateleira com frascos
    b += '<rect x="1180" y="420" width="320" height="16" fill="#8C6A3C"/>'
    for i, (h, c) in enumerate([(90, '#B8862F'), (120, '#3E5A4A'), (70, '#C0C4C8'), (100, '#7A2E22')]):
        b += f'<rect x="{1200+i*75}" y="{420-h}" width="50" height="{h}" rx="10" fill="{c}"/>'
    b += '<rect x="110" y="420" width="320" height="16" fill="#8C6A3C"/>'
    for i, (h, c) in enumerate([(110, '#3E5A4A'), (80, '#B8862F'), (60, '#C0C4C8')]):
        b += f'<rect x="{140+i*90}" y="{420-h}" width="56" height="{h}" rx="10" fill="{c}"/>'
    return svg(b + grain, defs)

# ---------- PERSONALIZADO ----------
def per1():
    defs = (lg('bg', [(0, '#0F0B1E', None), (1, '#1A1033', None)]) + rg('a', [(0, '#7C5CFF', .9), (1, '#7C5CFF', 0)]) + rg('c', [(0, '#00D1B2', .8), (1, '#00D1B2', 0)])
            + rg('d', [(0, '#FF5C8A', .75), (1, '#FF5C8A', 0)]) + BLUR('b', 50) + GRAIN)
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    b += '<circle cx="560" cy="420" r="420" fill="url(#a)"/><circle cx="1120" cy="560" r="400" fill="url(#c)"/><circle cx="900" cy="230" r="300" fill="url(#d)"/>'
    b += '<path d="M200 700 C500 420, 900 980, 1400 560" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3" fill="none"/>'
    b += '<path d="M200 740 C520 460, 880 1020, 1400 600" stroke="#FFFFFF" stroke-opacity=".25" stroke-width="2" fill="none"/>'
    b += '<rect x="620" y="300" width="360" height="400" rx="36" fill="#FFFFFF" fill-opacity=".08" stroke="#FFFFFF" stroke-opacity=".35"/>'
    b += '<circle cx="800" cy="440" r="70" fill="#FFFFFF" fill-opacity=".14"/><rect x="680" y="560" width="240" height="18" rx="9" fill="#FFFFFF" fill-opacity=".25"/><rect x="720" y="600" width="160" height="14" rx="7" fill="#FFFFFF" fill-opacity=".15"/>'
    return svg(b + grain, defs)

def per2():
    defs = lg('bg', [(0, '#F7F5F0', None), (1, '#ECE8DF', None)]) + BLUR('b', 18) + GRAIN
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    shapes = [('circle', 470, 470, 250, '#1F2A44'), ('rect', 760, 240, 420, '#E4572E'), ('circle', 1210, 640, 160, '#F2C14E'), ('tri', 980, 820, 220, '#4C9F70')]
    for k, x, y, s, c in shapes:
        sh = f' filter="url(#b)" opacity=".18" transform="translate(16 22)"'
        if k == 'circle':
            b += f'<circle cx="{x}" cy="{y}" r="{s}" fill="#000"{sh}/><circle cx="{x}" cy="{y}" r="{s}" fill="{c}"/>'
        elif k == 'rect':
            b += f'<rect x="{x}" y="{y}" width="{s}" height="{s*.9:.0f}" rx="24" fill="#000"{sh}/><rect x="{x}" y="{y}" width="{s}" height="{s*.9:.0f}" rx="24" fill="{c}"/>'
        else:
            p = f'{x},{y-s} {x+s},{y+s*.6:.0f} {x-s},{y+s*.6:.0f}'
            b += f'<polygon points="{p}" fill="#000"{sh}/><polygon points="{p}" fill="{c}"/>'
    b += '<circle cx="470" cy="470" r="250" fill="none" stroke="#F7F5F0" stroke-width="3" stroke-dasharray="2 14"/>'
    for i in range(8):
        b += f'<circle cx="{180+i*36}" cy="860" r="6" fill="#1F2A44"/>'
    b += '<path d="M1340 160 l80 80 M1420 160 l-80 80" stroke="#1F2A44" stroke-width="10" stroke-linecap="round"/>'
    return svg(b + grain, defs)

for seg, fns in {'tecnologia': (tec1, tec2), 'academia': (aca1, aca2), 'clinica': (cli1, cli2), 'restaurante': (res1, res2),
                 'imobiliaria': (imo1, imo2), 'barbearia': (bar1, bar2), 'personalizado': (per1, per2)}.items():
    for n, fn in enumerate(fns, 1):
        save(seg, n, fn())
print('ok')
