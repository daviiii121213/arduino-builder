#!/usr/bin/env python3
"""
Gerador das ilustrações originais da DevGenius (SVG).

Todas as imagens de soluções e projetos do site são composições vetoriais
originais geradas por este script. Para regenerar:

    python3 tools/generate-images.py

Os arquivos são gravados em assets/images/solucoes/ e assets/images/projetos/.
"""
from pathlib import Path
import math
import random

ROOT = Path(__file__).resolve().parent.parent
OUT_SERV = ROOT / "assets" / "images" / "solucoes"
OUT_PROJ = ROOT / "assets" / "images" / "projetos"

BLUE = "#438CFF"
CYAN = "#00C8FF"
BG0 = "#07090E"
BG1 = "#0D1220"
TXT = "#FFFFFF"
TXT2 = "#A4A9B8"
FONT = "Inter, 'Segoe UI', Roboto, Arial, sans-serif"


# --------------------------------------------------------------------------- #
# Primitivas
# --------------------------------------------------------------------------- #
def defs_common(accent_a=BLUE, accent_b=CYAN):
    return f"""
  <linearGradient id="gAccent" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{accent_a}"/><stop offset="1" stop-color="{accent_b}"/>
  </linearGradient>
  <linearGradient id="gAccentH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="{accent_a}"/><stop offset="1" stop-color="{accent_b}"/>
  </linearGradient>
  <linearGradient id="gPanel" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#121A2D"/><stop offset="1" stop-color="#0A0F1B"/>
  </linearGradient>
  <linearGradient id="gCard" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#18223A"/><stop offset="1" stop-color="#0E1424"/>
  </linearGradient>
  <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{accent_a}" stop-opacity=".25"/><stop offset="1" stop-color="{accent_a}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="gChrome" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#F4F8FF"/><stop offset=".35" stop-color="#8FA6C9"/>
    <stop offset=".55" stop-color="#1B2640"/><stop offset=".8" stop-color="{accent_a}"/>
    <stop offset="1" stop-color="#DDF6FF"/>
  </linearGradient>
  <radialGradient id="gGlow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="{accent_a}" stop-opacity=".22"/><stop offset="1" stop-color="{accent_a}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gGlowC" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="{accent_b}" stop-opacity=".14"/><stop offset="1" stop-color="{accent_b}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gSphere" cx=".35" cy=".3" r=".75">
    <stop offset="0" stop-color="#E9F4FF"/><stop offset=".25" stop-color="{accent_b}"/>
    <stop offset=".6" stop-color="{accent_a}"/><stop offset="1" stop-color="#0A1330"/>
  </radialGradient>
  <pattern id="pGrid" width="40" height="40" patternUnits="userSpaceOnUse">
    <path d="M40 0H0V40" fill="none" stroke="#FFFFFF" stroke-opacity=".05"/>
  </pattern>
  <filter id="fBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="fSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="fShadow" x="-20%" y="-20%" width="140%" height="150%">
    <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#000" flood-opacity=".55"/>
  </filter>"""


def svg(w, h, body, title, extra_defs="", accent_a=BLUE, accent_b=CYAN):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
        f'role="img" aria-label="{title}"><title>{title}</title>'
        f"<defs>{defs_common(accent_a, accent_b)}{extra_defs}</defs>{body}</svg>\n"
    )


def rect(x, y, w, h, r=0, fill="url(#gCard)", op=1, stroke=None, sw=1, extra=""):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    o = f' opacity="{op}"' if op != 1 else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s}{o} {extra}/>'


def circ(cx, cy, r, fill, op=1, stroke=None, sw=1, extra=""):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    o = f' opacity="{op}"' if op != 1 else ""
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"{s}{o} {extra}/>'


def text(x, y, t, size=14, fill=TXT, weight=600, anchor="start", op=1, ls=0):
    o = f' opacity="{op}"' if op != 1 else ""
    return (
        f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}"{o}>{t}</text>'
    )


def bars(x, y, widths, h=8, gap=14, fill="#FFFFFF", op=0.18, r=None):
    r = h / 2 if r is None else r
    return "".join(rect(x, y + i * gap, w, h, r, fill, op) for i, w in enumerate(widths))


def background(w, h, glow1=(0.75, 0.25), glow2=(0.15, 0.9)):
    return (
        rect(0, 0, w, h, 0, BG0)
        + rect(0, 0, w, h, 0, "url(#pGrid)")
        + f'<ellipse cx="{w*glow1[0]}" cy="{h*glow1[1]}" rx="{w*.45}" ry="{h*.5}" fill="url(#gGlow)"/>'
        + f'<ellipse cx="{w*glow2[0]}" cy="{h*glow2[1]}" rx="{w*.35}" ry="{h*.35}" fill="url(#gGlowC)" opacity=".6"/>'
    )


def browser(x, y, w, h, url="", r=14):
    bar = 34
    out = f'<g filter="url(#fShadow)">{rect(x, y, w, h, r, "url(#gPanel)", 1, "#FFFFFF22")}</g>'
    out += rect(x, y, w, bar, r, "#0F1626")
    out += rect(x, y + bar - r, w, r, 0, "#0F1626")
    out += f'<line x1="{x}" y1="{y+bar}" x2="{x+w}" y2="{y+bar}" stroke="#FFFFFF" stroke-opacity=".08"/>'
    for i, c in enumerate(["#FF5F57", "#FEBC2E", "#28C840"]):
        out += circ(x + 18 + i * 16, y + bar / 2, 5, c, 0.85)
    pw = min(w * 0.42, 300)
    out += rect(x + w / 2 - pw / 2, y + 9, pw, 16, 8, "#FFFFFF", 0.06)
    if url:
        out += text(x + w / 2, y + 21, url, 10, TXT2, 500, "middle")
    return out


def line_chart(x, y, w, h, pts, stroke="url(#gAccentH)", area=True, sw=3):
    n = len(pts)
    mx, mn = max(pts), min(pts)
    coords = [
        (x + i * w / (n - 1), y + h - (p - mn) / ((mx - mn) or 1) * h * 0.85 - h * 0.05)
        for i, p in enumerate(pts)
    ]
    d = f"M{coords[0][0]:.1f} {coords[0][1]:.1f}"
    for i in range(1, n):
        (x0, y0), (x1, y1) = coords[i - 1], coords[i]
        cx = (x0 + x1) / 2
        d += f" C{cx:.1f} {y0:.1f} {cx:.1f} {y1:.1f} {x1:.1f} {y1:.1f}"
    out = ""
    if area:
        out += f'<path d="{d} L{x+w} {y+h} L{x} {y+h} Z" fill="url(#gArea)"/>'
    out += f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round"/>'
    lx, ly = coords[-1]
    out += circ(lx, ly, 5, CYAN) + circ(lx, ly, 12, CYAN, 0.2)
    return out


def bar_chart(x, y, w, h, vals, fill="url(#gAccent)"):
    n = len(vals)
    bw = w / n * 0.55
    out = ""
    for i, v in enumerate(vals):
        bh = h * v
        bx = x + i * w / n + (w / n - bw) / 2
        out += rect(bx, y + h - bh, bw, bh, min(6, bw / 2), fill, 0.35 + 0.65 * v)
    return out


def donut(cx, cy, r, frac, sw=14, label=""):
    c = 2 * math.pi * r
    out = circ(cx, cy, r, "none", 1, "#FFFFFF14", sw)
    out += (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="url(#gAccent)" stroke-width="{sw}" '
        f'stroke-linecap="round" stroke-dasharray="{c*frac:.1f} {c:.1f}" transform="rotate(-90 {cx} {cy})"/>'
    )
    if label:
        out += text(cx, cy + 7, label, r * 0.42, TXT, 700, "middle")
    return out


def sidebar(x, y, h, w=64, active=1):
    out = rect(x, y, w, h, 0, "#0B111E")
    out += rect(x + w / 2 - 14, y + 18, 28, 28, 8, "url(#gAccent)")
    for i in range(6):
        cy = y + 80 + i * 44
        if i == active:
            out += rect(x + 10, cy - 14, w - 20, 28, 8, BLUE, 0.18)
        out += rect(x + w / 2 - 8, cy - 8, 16, 16, 4, TXT if i == active else TXT2, 0.9 if i == active else 0.35)
    return out


def kpi(x, y, w, h, label, value, delta, spark):
    out = rect(x, y, w, h, 12, "url(#gCard)", 1, "#FFFFFF12")
    out += text(x + 16, y + 26, label, 11, TXT2, 500)
    out += text(x + 16, y + 56, value, 22, TXT, 700)
    out += text(x + 16, y + 78, delta, 11, CYAN, 600)
    out += line_chart(x + w * 0.5, y + 34, w * 0.42, h * 0.45, spark, area=False, sw=2)
    return out


def iso_building(x, y, s, fill_top="#2A4C8F", fill_l="#13244A", fill_r="#1C3870", hgt=1.0):
    """Bloco isométrico simples (para composições de arquitetura/empresa)."""
    h = 120 * s * hgt
    w = 60 * s
    top = f"M{x} {y} L{x+w} {y-w*.5} L{x+2*w} {y} L{x+w} {y+w*.5} Z"
    left = f"M{x} {y} L{x+w} {y+w*.5} L{x+w} {y+w*.5+h} L{x} {y+h} Z"
    right = f"M{x+w} {y+w*.5} L{x+2*w} {y} L{x+2*w} {y+h} L{x+w} {y+w*.5+h} Z"
    out = f'<path d="{left}" fill="{fill_l}"/><path d="{right}" fill="{fill_r}"/><path d="{top}" fill="{fill_top}"/>'
    # janelas
    for row in range(int(h // (16 * s))):
        wy = y + w * .5 + 10 * s + row * 16 * s
        if wy + 8 * s > y + w * .5 + h - 4:
            break
        for col in range(2):
            wx = x + w + 10 * s + col * 22 * s
            on = (row + col) % 3 == 0
            out += (
                f'<path d="M{wx} {wy - (wx-(x+w))*.5} l{12*s} {-6*s} l0 {7*s} l{-12*s} {6*s} Z" '
                f'fill="{CYAN if on else "#FFFFFF"}" opacity="{0.8 if on else 0.08}"/>'
            )
    return out


def torus_ring(cx, cy, rx, ry, sw=26, rot=-18):
    """Anel cromado estilizado (assinatura visual da DevGenius)."""
    return (
        f'<g transform="rotate({rot} {cx} {cy})">'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="{sw+6}" filter="url(#fSoft)" transform="translate(0 14)"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="url(#gChrome)" stroke-width="{sw}"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="2" transform="translate(0 {-sw*.32})"/>'
        f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="{CYAN}" stroke-opacity=".7" stroke-width="2" transform="translate(0 {sw*.38})"/>'
        "</g>"
    )


def write(path, content):
    path.write_text(content, encoding="utf-8")
    print(f"  {path.relative_to(ROOT)}  ({len(content)//1024} KB)")


# --------------------------------------------------------------------------- #
# Soluções (800 x 600)
# --------------------------------------------------------------------------- #
def serv_institucional():
    W, H = 800, 600
    b = background(W, H)
    bx, by, bw, bh = 60, 70, 680, 460
    b += browser(bx, by, bw, bh, "suaempresa.com.br")
    ix, iy = bx + 30, by + 56
    # navegação
    b += rect(ix, iy, 22, 22, 6, "url(#gAccent)") + rect(ix + 30, iy + 7, 70, 8, 4, TXT, 0.8)
    b += "".join(rect(ix + 300 + i * 58, iy + 7, 42, 8, 4, TXT, 0.25) for i in range(4))
    b += rect(ix + 540, iy, 80, 22, 11, "url(#gAccentH)")
    # hero
    b += rect(ix, iy + 62, 64, 16, 8, BLUE, 0.2) + rect(ix + 8, iy + 67, 48, 6, 3, CYAN, 0.9)
    b += bars(ix, iy + 92, [260, 300, 180], 20, 30, TXT, 0.92, 6)
    b += bars(ix, iy + 192, [280, 250, 200], 7, 15, TXT2, 0.45)
    b += rect(ix, iy + 250, 120, 34, 17, "url(#gAccentH)") + rect(ix + 132, iy + 250, 110, 34, 17, "none", 1, "#FFFFFF44")
    # imagem do hero: cidade isométrica
    cx0, cy0 = ix + 330, iy + 62
    b += rect(cx0, cy0, 290, 222, 16, "url(#gCard)", 1, "#FFFFFF14")
    b += f'<ellipse cx="{cx0+150}" cy="{cy0+120}" rx="130" ry="90" fill="url(#gGlow)"/>'
    b += f'<clipPath id="cpHero"><rect x="{cx0}" y="{cy0}" width="290" height="222" rx="16"/></clipPath><g clip-path="url(#cpHero)">'
    b += iso_building(cx0 + 40, cy0 + 120, 0.75, hgt=0.7)
    b += iso_building(cx0 + 130, cy0 + 75, 0.9, hgt=1.15)
    b += iso_building(cx0 + 195, cy0 + 140, 0.6, hgt=0.55)
    b += "</g>"
    # cards de recursos
    for i in range(3):
        fx = ix + i * 210
        fy = iy + 310
        b += rect(fx, fy, 196, 74, 12, "#FFFFFF", 0.04, "#FFFFFF14")
        b += circ(fx + 26, fy + 37, 14, "url(#gAccent)", 0.9)
        b += bars(fx + 50, fy + 24, [110, 80], 7, 16, TXT, 0.3)
    return svg(W, H, b, "Ilustração de site institucional premium em um navegador")


def serv_landing():
    W, H = 800, 600
    b = background(W, H, (0.3, 0.3), (0.85, 0.85))
    bx, by, bw, bh = 40, 60, 560, 420
    b += browser(bx, by, bw, bh, "lancamento.com.br")
    ix = bx + bw / 2
    b += rect(ix - 60, by + 70, 120, 18, 9, BLUE, 0.2) + text(ix, by + 83, "NOVO LANÇAMENTO", 9, CYAN, 700, "middle", 1, 1.2)
    b += bars(ix - 190, by + 104, [380], 22, 30, TXT, 0.95, 7) + bars(ix - 140, by + 134, [280], 22, 30, TXT, 0.95, 7)
    b += bars(ix - 150, by + 176, [300, 220], 7, 14, TXT2, 0.4)
    b += f'<ellipse cx="{ix}" cy="{by+290}" rx="150" ry="70" fill="url(#gGlow)"/>'
    b += f'<ellipse cx="{ix}" cy="{by+360}" rx="110" ry="14" fill="#000" opacity=".6" filter="url(#fSoft)"/>'
    b += circ(ix, by + 290, 64, "url(#gSphere)")
    b += f'<ellipse cx="{ix}" cy="{by+290}" rx="104" ry="24" fill="none" stroke="url(#gAccentH)" stroke-width="3" opacity=".8" transform="rotate(-12 {ix} {by+290})"/>'
    # CTA
    b += rect(ix - 70, by + 214, 140, 34, 17, "url(#gAccentH)")
    b += text(ix, by + 236, "Quero conhecer", 12, BG0, 700, "middle")
    b += (
        f'<rect x="{ix-70}" y="{by+214}" width="140" height="34" rx="17" fill="none" stroke="{CYAN}" stroke-width="2">'
        '<animate attributeName="opacity" values=".9;0;.9" dur="2.4s" repeatCount="indefinite"/>'
        "</rect>"
    )
    # celular com formulário
    px, py, pw, ph = 560, 150, 200, 400
    b += f'<g filter="url(#fShadow)">{rect(px, py, pw, ph, 30, "#05070C", 1, "#FFFFFF30", 2)}</g>'
    b += rect(px + 8, py + 8, pw - 16, ph - 16, 24, "url(#gPanel)")
    b += rect(px + pw / 2 - 30, py + 16, 60, 10, 5, "#000")
    b += bars(px + 24, py + 56, [130, 100], 12, 20, TXT, 0.9, 4)
    b += bars(px + 24, py + 104, [150, 120], 6, 12, TXT2, 0.4)
    for i, lab in enumerate(["Nome", "E-mail", "Telefone"]):
        fy = py + 150 + i * 52
        b += text(px + 24, fy, lab, 9, TXT2, 500)
        b += rect(px + 24, fy + 8, pw - 48, 28, 8, "#FFFFFF", 0.05, "#FFFFFF20")
    b += rect(px + 24, py + 310, pw - 48, 34, 17, "url(#gAccentH)")
    b += text(px + pw / 2, py + 332, "Enviar", 12, BG0, 700, "middle")
    # cursor
    b += (
        f'<g transform="translate({ix+40} {by+236})"><path d="M0 0 L0 22 L6 16 L11 26 L15 24 L10 14 L18 14 Z" fill="#fff" stroke="#07090E" stroke-width="1.5"/>'
        f'<circle r="10" fill="none" stroke="{CYAN}" stroke-width="2"><animate attributeName="r" values="4;22" dur="1.6s" repeatCount="indefinite"/>'
        '<animate attributeName="opacity" values="1;0" dur="1.6s" repeatCount="indefinite"/></circle></g>'
    )
    return svg(W, H, b, "Ilustração de landing page com chamada para ação e formulário em celular")


def dashboard(W, H, x, y, w, h, title="Visão geral", seed=3, accent=BLUE):
    rnd = random.Random(seed)
    out = rect(x, y, w, h, 16, "url(#gPanel)", 1, "#FFFFFF18")
    out += f'<clipPath id="cpDash{seed}"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16"/></clipPath><g clip-path="url(#cpDash{seed})">'
    out += sidebar(x, y, h, 64)
    cx = x + 88
    cw = w - 88 - 24
    out += text(cx, y + 40, title, 18, TXT, 700)
    out += rect(cx + cw - 180, y + 22, 140, 26, 13, "#FFFFFF", 0.05, "#FFFFFF18")
    out += circ(cx + cw - 14, y + 35, 14, "url(#gAccent)")
    kw = (cw - 36) / 4
    labels = [("Usuários ativos", "8.420", "+12,4%"), ("Pedidos", "1.286", "+8,1%"), ("Receita", "R$ 94 mil", "+15,7%"), ("Satisfação", "97%", "+2,3%")]
    for i, (lab, val, dl) in enumerate(labels):
        out += kpi(cx + i * (kw + 12), y + 64, kw, 96, lab, val, dl, [rnd.random() + j * 0.15 for j in range(8)])
    gy = y + 176
    gh = h - 176 - 24
    lw = cw * 0.62
    out += rect(cx, gy, lw, gh, 12, "url(#gCard)", 1, "#FFFFFF12")
    out += text(cx + 18, gy + 28, "Desempenho mensal", 12, TXT, 600)
    for k in range(4):
        ly = gy + 50 + k * (gh - 70) / 3
        out += f'<line x1="{cx+18}" y1="{ly}" x2="{cx+lw-18}" y2="{ly}" stroke="#FFFFFF" stroke-opacity=".06"/>'
    pts = [3 + math.sin(i * 0.7) * 1.2 + i * 0.35 + rnd.random() * 0.6 for i in range(12)]
    out += line_chart(cx + 18, gy + 46, lw - 36, gh - 66, pts)
    rx = cx + lw + 12
    rw = cw - lw - 12
    rh1 = gh * 0.5 - 6
    out += rect(rx, gy, rw, rh1, 12, "url(#gCard)", 1, "#FFFFFF12")
    out += text(rx + 16, gy + 26, "Metas", 12, TXT, 600)
    out += donut(rx + rw / 2, gy + rh1 / 2 + 12, min(rw, rh1) * 0.28, 0.72, 12, "72%")
    out += rect(rx, gy + rh1 + 12, rw, rh1, 12, "url(#gCard)", 1, "#FFFFFF12")
    out += text(rx + 16, gy + rh1 + 38, "Canais", 12, TXT, 600)
    out += bar_chart(rx + 16, gy + rh1 + 50, rw - 32, rh1 - 64, [0.5, 0.8, 0.62, 0.95, 0.7, 0.4])
    out += "</g>"
    return out


def serv_sistemas():
    W, H = 800, 600
    b = background(W, H, (0.6, 0.2), (0.1, 0.8))
    b += f'<g filter="url(#fShadow)">{dashboard(W, H, 40, 50, 720, 500, "Painel administrativo", 3)}</g>'
    return svg(W, H, b, "Ilustração de sistema web com painel administrativo, indicadores e gráficos")


def serv_identidade():
    W, H = 800, 600
    b = background(W, H, (0.5, 0.45), (0.9, 0.1))
    # cartão principal com marca abstrata
    b += f'<g filter="url(#fShadow)">{rect(70, 80, 360, 300, 22, "url(#gPanel)", 1, "#FFFFFF1A")}</g>'
    mx, my = 250, 205
    b += f'<ellipse cx="{mx}" cy="{my}" rx="120" ry="100" fill="url(#gGlow)"/>'
    b += f'<path d="M{mx-55} {my-60} h60 a60 60 0 0 1 0 120 h-60 Z" fill="url(#gAccent)"/>'
    b += f'<path d="M{mx-25} {my-30} h30 a30 30 0 0 1 0 60 h-30 Z" fill="{BG0}"/>'
    b += circ(mx + 52, my - 52, 12, CYAN)
    b += text(250, 345, "SUA MARCA", 15, TXT, 800, "middle", 1, 6)
    # paleta
    sw = ["#07090E", "#0D1220", BLUE, CYAN, "#FFFFFF"]
    for i, c in enumerate(sw):
        b += rect(460 + i * 58, 80, 50, 120, 12, c, 1, "#FFFFFF22")
        b += text(485 + i * 58, 222, c.upper(), 8, TXT2, 500, "middle")
    # tipografia
    b += rect(460, 245, 282, 135, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += text(480, 330, "Aa", 72, "url(#gAccentH)", 800)
    b += text(600, 290, "Tipografia", 13, TXT, 700)
    b += bars(600, 304, [110, 90, 120, 70], 6, 13, TXT2, 0.35)
    # componentes de interface
    b += rect(70, 410, 672, 130, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += rect(96, 440, 130, 38, 19, "url(#gAccentH)") + text(161, 464, "Botão primário", 11, BG0, 700, "middle")
    b += rect(96, 488, 130, 34, 17, "none", 1, "#FFFFFF44") + text(161, 510, "Secundário", 11, TXT, 600, "middle")
    b += rect(250, 440, 200, 82, 14, "#FFFFFF", 0.04, "#FFFFFF18")
    b += circ(276, 466, 12, "url(#gAccent)") + bars(296, 460, [120, 90], 6, 13, TXT, 0.35) + bars(266, 496, [160], 6, 13, TXT2, 0.3)
    # toggle e ícones
    b += rect(478, 446, 52, 28, 14, BLUE) + circ(516, 460, 10, "#fff")
    b += rect(478, 488, 52, 28, 14, "#FFFFFF", 0.12) + circ(492, 502, 10, TXT2)
    for i in range(4):
        b += rect(556 + i * 44, 446, 34, 34, 10, "#FFFFFF", 0.05, "#FFFFFF18")
        b += circ(573 + i * 44, 463, 7, "url(#gAccent)" if i % 2 == 0 else CYAN, 0.9)
    b += bars(556, 494, [160, 120], 6, 13, TXT2, 0.3)
    return svg(W, H, b, "Composição de identidade digital com marca, paleta de cores, tipografia e componentes")


def serv_automacao():
    W, H = 800, 600
    b = background(W, H, (0.5, 0.5), (0.1, 0.1))
    # placa
    px, py, pw, ph = 250, 190, 300, 220
    b += f'<g filter="url(#fShadow)">{rect(px, py, pw, ph, 18, "#0B1E3A", 1, "#438CFF66", 2)}</g>'
    for i in range(14):
        b += rect(px + 20 + i * 19, py + 12, 10, 14, 2, "#C9D3E6", 0.7)
        b += rect(px + 20 + i * 19, py + ph - 26, 10, 14, 2, "#C9D3E6", 0.7)
    # trilhas internas
    rnd = random.Random(7)
    for i in range(9):
        y0 = py + 50 + i * 15
        b += f'<path d="M{px+20} {y0} h{rnd.randint(30,60)} l14 14 h{rnd.randint(20,50)}" fill="none" stroke="{BLUE}" stroke-opacity=".35" stroke-width="2"/>'
    # chip
    cx, cy = px + pw / 2 + 40, py + ph / 2
    b += rect(cx - 55, cy - 55, 110, 110, 10, "#11151F", 1, "#FFFFFF30")
    for i in range(8):
        for s in (-1, 1):
            b += rect(cx - 47 + i * 13, cy + s * 62 - 4, 6, 8, 1, "#C9D3E6", 0.8)
            b += rect(cx + s * 62 - 4, cy - 47 + i * 13, 8, 6, 1, "#C9D3E6", 0.8)
    b += rect(cx - 38, cy - 38, 76, 76, 6, "url(#gAccent)", 0.18)
    b += text(cx, cy + 5, "MCU", 15, TXT, 800, "middle", 0.9, 2)
    b += circ(px + 34, py + ph - 48, 6, CYAN) + f'<circle cx="{px+34}" cy="{py+ph-48}" r="6" fill="{CYAN}"><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite"/></circle>'
    # nós conectados
    nodes = [
        (110, 120, "Sensor"), (110, 480, "Atuador"), (690, 120, "Nuvem"), (690, 480, "Painel"), (400, 70, "Wi-Fi"),
    ]
    anchors = [(px, py + 40), (px, py + ph - 40), (px + pw, py + 40), (px + pw, py + ph - 40), (px + pw / 2, py)]
    for i, ((nx, ny, lab), (ax, ay)) in enumerate(zip(nodes, anchors)):
        midx = (nx + ax) / 2
        d = f"M{ax} {ay} C{midx} {ay} {midx} {ny} {nx} {ny}" if i < 4 else f"M{ax} {ay} L{nx} {ny+38}"
        b += f'<path id="tr{i}" d="{d}" fill="none" stroke="url(#gAccentH)" stroke-width="2.5" stroke-opacity=".7" stroke-dasharray="6 6"/>'
        b += (
            f'<circle r="5" fill="{CYAN}"><animateMotion dur="{2.2+i*0.35:.2f}s" repeatCount="indefinite" '
            f'keyPoints="{"0;1" if i % 2 else "1;0"}" keyTimes="0;1" calcMode="linear"><mpath href="#tr{i}"/></animateMotion></circle>'
        )
        b += circ(nx, ny, 46, "url(#gGlow)", 0.7)
        b += circ(nx, ny, 36, "url(#gCard)", 1, "#438CFF88", 1.5)
        b += text(nx, ny + 62 if i != 4 else ny - 46, lab, 12, TXT2, 600, "middle")
    # ícones
    b += f'<g stroke="{CYAN}" stroke-width="2.5" fill="none" stroke-linecap="round">'
    b += f'<rect x="104" y="100" width="12" height="28" rx="6"/><circle cx="110" cy="134" r="8"/>'
    b += f'<circle cx="110" cy="480" r="10"/><path d="M110 462v-6M110 504v-6M92 480h-6M134 480h-6M97 467l-4-4M127 497l-4-4M123 467l4-4M97 493l-4 4"/>'
    b += f'<path d="M674 128h34a12 12 0 0 0 0-24a16 16 0 0 0-30-4a12 12 0 0 0-4 28Z"/>'
    b += f'<rect x="672" y="466" width="36" height="26" rx="4"/><path d="M680 486l8-8 6 5 8-9"/>'
    b += f'<path d="M386 72a20 20 0 0 1 28 0M392 79a11 11 0 0 1 16 0"/><circle cx="400" cy="86" r="2.5" fill="{CYAN}"/>'
    b += "</g>"
    return svg(W, H, b, "Ilustração de automação com microcontrolador conectado a sensores, atuadores, nuvem e painel")


# --------------------------------------------------------------------------- #
# Projetos (1440 x 900 — telas exibidas dentro de molduras de dispositivo)
# --------------------------------------------------------------------------- #
PW, PH = 1440, 900


def proj_devgenius():
    # Reproduz a composição do hero atual: título grande alinhado à esquerda,
    # objeto 3D à direita, linha fina e ações no rodapé. Cantos retos, azul chapado.
    b = background(PW, PH, (0.74, 0.5), (0.05, 0.95))
    b += text(70, 72, "DEVGENIUS", 22, TXT, 800, "start", 1, 3) + rect(229, 64, 7, 7, 0, BLUE)
    for i, lab in enumerate(["Início", "Sobre nós", "Soluções", "Projetos", "Parceiros", "Contato"]):
        b += text(640 + i * 92, 72, lab, 14, TXT if i == 0 else TXT2, 500)
    b += rect(640, 84, 40, 2, 0, BLUE)
    b += rect(1222, 48, 148, 38, 3, "none", 1, "#FFFFFF44") + text(1296, 72, "Fale com a gente", 13, TXT, 600, "middle")
    b += rect(70, 140, 9, 9, 0, BLUE) + text(92, 150, "Sites, plataformas digitais e automação", 14, TXT2, 500)
    cx, cy = 1070, 430
    b += f'<ellipse cx="{cx}" cy="{cy}" rx="360" ry="300" fill="url(#gGlow)"/>'
    b += torus_ring(cx, cy, 190, 150, 54, -22)
    b += circ(cx, cy, 70, "url(#gSphere)")
    b += circ(cx + 250, cy - 150, 16, "url(#gSphere)") + circ(cx - 255, cy - 60, 14, "url(#gSphere)")
    b += text(66, 330, "Transformamos", 92, TXT, 800, "start", 1, -3)
    b += text(66, 420, "ideias em", 92, TXT, 800, "start", 1, -3)
    b += text(66, 510, "possibilidades", 92, TXT, 800, "start", 1, -3)
    b += text(66, 600, "extraordinárias.", 92, BLUE, 800, "start", 1, -3)
    b += rect(70, 680, 1300, 1, 0, "#FFFFFF", 0.14)
    b += bars(70, 730, [420, 330], 9, 22, TXT2, 0.4)
    b += rect(900, 712, 220, 58, 3, BLUE) + text(996, 747, "Conheça a DevGenius", 15, BG0, 700, "middle") + text(1094, 747, "→", 16, BG0, 700, "middle")
    b += text(1160, 747, "Explore nossos projetos", 15, TXT, 600) + rect(1160, 758, 196, 1, 0, TXT)
    return svg(PW, PH, b, "Tela do site institucional da DevGenius com título em destaque e objeto 3D cromado")


def proj_painel():
    b = background(PW, PH, (0.5, 0.1), (0.9, 0.9))
    b += dashboard(PW, PH, 0, 0, PW, PH, "Gestão inteligente", 11)
    return svg(PW, PH, b, "Tela conceitual de painel de gestão com indicadores e gráficos")


def proj_landing():
    a, c = "#438CFF", "#00C8FF"
    b = rect(0, 0, PW, PH, 0, "#08070F") + rect(0, 0, PW, PH, 0, "url(#pGrid)")
    b += f'<ellipse cx="720" cy="560" rx="560" ry="360" fill="url(#gGlow)"/>'
    b += text(70, 70, "AURA", 24, TXT, 800, "start", 1, 6)
    for i, lab in enumerate(["Produto", "Recursos", "Especificações", "Reserva"]):
        b += text(880 + i * 130, 70, lab, 15, TXT2, 500)
    b += rect(620, 150, 200, 32, 16, a, 0.25) + text(720, 171, "PRÉ-VENDA ABERTA", 12, c, 700, "middle", 1, 2)
    b += text(720, 260, "O som do futuro", 76, TXT, 800, "middle")
    b += text(720, 340, "chegou mais cedo.", 76, "url(#gAccentH)", 800, "middle")
    b += bars(470, 380, [500], 10, 20, TXT2, 0.4)
    # produto: cápsula brilhante
    b += f'<ellipse cx="720" cy="790" rx="260" ry="26" fill="#000" opacity=".7" filter="url(#fSoft)"/>'
    b += rect(470, 520, 500, 240, 120, "url(#gSphere)")
    b += rect(500, 540, 440, 70, 35, "#FFFFFF", 0.18)
    b += circ(720, 640, 54, "#07090E", 0.85) + circ(720, 640, 40, "url(#gAccent)", 0.9)
    # contagem
    for i, (n, l) in enumerate([("12", "dias"), ("08", "horas"), ("45", "min")]):
        x = 110 + i * 120
        b += rect(x, 560, 100, 100, 18, "#FFFFFF", 0.05, "#FFFFFF22")
        b += text(x + 50, 615, n, 36, TXT, 800, "middle") + text(x + 50, 642, l, 12, TXT2, 500, "middle")
    b += rect(1050, 590, 290, 62, 31, "url(#gAccentH)") + text(1195, 628, "Reservar agora", 18, "#08070F", 800, "middle")
    return svg(PW, PH, b, "Tela conceitual de landing page de lançamento de produto", accent_a=a, accent_b=c)


def gauge(cx, cy, r, frac, label, value):
    start, end = math.radians(150), math.radians(150 + 240 * frac)
    out = ""
    arc_full = f"M{cx+r*math.cos(start):.1f} {cy+r*math.sin(start):.1f} A{r} {r} 0 1 1 {cx+r*math.cos(math.radians(30)):.1f} {cy+r*math.sin(math.radians(30)):.1f}"
    large = 1 if 240 * frac > 180 else 0
    arc = f"M{cx+r*math.cos(start):.1f} {cy+r*math.sin(start):.1f} A{r} {r} 0 {large} 1 {cx+r*math.cos(end):.1f} {cy+r*math.sin(end):.1f}"
    out += f'<path d="{arc_full}" fill="none" stroke="#FFFFFF" stroke-opacity=".08" stroke-width="16" stroke-linecap="round"/>'
    out += f'<path d="{arc}" fill="none" stroke="url(#gAccentH)" stroke-width="16" stroke-linecap="round"/>'
    out += text(cx, cy + 10, value, 34, TXT, 800, "middle") + text(cx, cy + 40, label, 13, TXT2, 500, "middle")
    return out


def proj_iot():
    b = background(PW, PH, (0.8, 0.2), (0.2, 0.9))
    b += sidebar(0, 0, PH, 80, 2)
    b += text(120, 66, "Monitor IoT", 26, TXT, 800) + text(120, 94, "Estufa — Módulo 01", 14, TXT2, 500)
    b += rect(1180, 40, 200, 40, 20, "#FFFFFF", 0.05, "#FFFFFF22") + circ(1204, 60, 6, "#28C840") + text(1220, 65, "Dispositivo online", 13, TXT, 600)
    cards = [("Temperatura", "24,6 °C", 0.55), ("Umidade", "68%", 0.68), ("Luminosidade", "812 lx", 0.8)]
    for i, (lab, val, f) in enumerate(cards):
        x = 120 + i * 300
        b += rect(x, 130, 280, 250, 18, "url(#gCard)", 1, "#FFFFFF14")
        b += gauge(x + 140, 270, 90, f, lab, val)
    b += rect(1040, 130, 340, 250, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += text(1064, 166, "Dispositivos", 16, TXT, 700)
    for i, (n, on) in enumerate([("Sensor DHT", 1), ("Relé bomba", 1), ("LDR", 1), ("Ventilação", 0)]):
        y = 200 + i * 42
        b += rect(1064, y, 292, 34, 10, "#FFFFFF", 0.04) + text(1080, y + 22, n, 13, TXT, 500)
        b += rect(1296, y + 8, 40, 18, 9, BLUE if on else "#FFFFFF", 1 if on else 0.15) + circ(1326 if on else 1306, y + 17, 7, "#fff")
    b += rect(120, 404, 880, 450, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += text(144, 442, "Leituras em tempo real", 16, TXT, 700)
    for k in range(5):
        y = 480 + k * 85
        b += f'<line x1="144" y1="{y}" x2="976" y2="{y}" stroke="#FFFFFF" stroke-opacity=".06"/>'
    b += line_chart(144, 470, 832, 360, [3 + math.sin(i / 2) + math.sin(i / 5) * 0.8 for i in range(24)])
    b += rect(1024, 404, 356, 450, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += text(1048, 442, "Placa conectada", 16, TXT, 700)
    b += rect(1084, 520, 236, 160, 12, "#0B1E3A", 1, "#438CFF66", 2)
    b += rect(1190, 560, 80, 80, 6, "#11151F", 1, "#FFFFFF30") + text(1230, 606, "MCU", 14, TXT, 800, "middle")
    for i in range(10):
        b += rect(1100 + i * 21, 528, 9, 12, 2, "#C9D3E6", 0.7)
    b += circ(1110, 660, 6, CYAN)
    b += bars(1048, 720, [300, 240, 270], 8, 22, TXT2, 0.3)
    return svg(PW, PH, b, "Tela conceitual de monitoramento IoT com sensores e placa microcontrolada")


def proj_agenda():
    a, c = "#438CFF", "#2EE6A6"
    b = background(PW, PH, (0.3, 0.1), (0.9, 0.8))
    b += sidebar(0, 0, PH, 80, 3)
    b += text(120, 70, "Agenda", 28, TXT, 800) + text(120, 98, "Dezembro", 15, TXT2, 500)
    b += rect(1190, 44, 190, 44, 22, "url(#gAccentH)") + text(1285, 72, "+ Novo horário", 15, BG0, 700, "middle")
    gx, gy, cw, ch = 120, 130, 140, 140
    b += rect(gx, gy, cw * 7, ch * 5 + 40, 18, "url(#gCard)", 1, "#FFFFFF14")
    for i, d in enumerate(["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]):
        b += text(gx + 16 + i * cw, gy + 28, d, 13, TXT2, 600)
    rnd = random.Random(5)
    for r in range(5):
        for col in range(7):
            x, y = gx + col * cw, gy + 40 + r * ch
            b += rect(x, y, cw, ch, 0, "none", 1, "#FFFFFF0D")
            day = r * 7 + col + 1
            if day <= 31:
                b += text(x + 14, y + 26, str(day), 14, TXT if day != 9 else CYAN, 600)
                if day == 9:
                    b += circ(x + 20, y + 21, 15, "none", 1, CYAN, 1.5)
                if rnd.random() < 0.45:
                    b += rect(x + 10, y + 44, cw - 20, 26, 7, a if rnd.random() < 0.5 else c, 0.25)
                    b += rect(x + 10, y + 44, 4, 26, 2, a if rnd.random() < 0.5 else c)
                    b += rect(x + 22, y + 54, cw - 50, 6, 3, TXT, 0.5)
                if rnd.random() < 0.25:
                    b += rect(x + 10, y + 78, cw - 20, 26, 7, c, 0.2) + rect(x + 22, y + 88, cw - 60, 6, 3, TXT, 0.4)
    b += rect(1120 + 20, 130, 260, 740, 18, "url(#gCard)", 1, "#FFFFFF14")
    b += text(1160, 170, "Próximos", 17, TXT, 700)
    for i in range(6):
        y = 196 + i * 108
        b += rect(1160, y, 220, 92, 12, "#FFFFFF", 0.04, "#FFFFFF14")
        b += circ(1188, y + 30, 14, "url(#gAccent)" if i % 2 == 0 else c)
        b += bars(1212, y + 20, [120, 80], 7, 16, TXT, 0.35) + bars(1176, y + 64, [160], 6, 12, TXT2, 0.3)
    return svg(PW, PH, b, "Tela conceitual de plataforma de agendamentos com calendário mensal", accent_a=a, accent_b=c)


def proj_portfolio():
    b = background(PW, PH, (0.5, 0.5), (0.1, 0.1))
    b += text(70, 80, "Galeria 3D", 30, TXT, 800) + text(70, 110, "Coleção de objetos interativos", 15, TXT2, 500)
    for i, lab in enumerate(["Todos", "Formas", "Materiais", "Luz"]):
        b += rect(860 + i * 130, 56, 116, 40, 20, "url(#gAccentH)" if i == 0 else "#FFFFFF", 1 if i == 0 else 0.05, None if i == 0 else "#FFFFFF22")
        b += text(918 + i * 130, 81, lab, 14, BG0 if i == 0 else TXT, 600, "middle")
    shapes = ["sphere", "ring", "cube", "capsule", "ring2", "spheres"]
    for i, s in enumerate(shapes):
        col, row = i % 3, i // 3
        x, y = 70 + col * 440, 150 + row * 370
        b += rect(x, y, 420, 350, 22, "url(#gCard)", 1, "#FFFFFF14")
        cx, cy = x + 210, y + 160
        b += f'<ellipse cx="{cx}" cy="{cy}" rx="150" ry="120" fill="url(#gGlow)"/>'
        b += f'<ellipse cx="{cx}" cy="{cy+110}" rx="90" ry="12" fill="#000" opacity=".6" filter="url(#fSoft)"/>'
        if s == "sphere":
            b += circ(cx, cy, 86, "url(#gSphere)")
        elif s == "ring":
            b += torus_ring(cx, cy, 100, 70, 30, -20)
        elif s == "cube":
            k = 70
            b += f'<path d="M{cx} {cy-k} L{cx+k} {cy-k/2} L{cx} {cy} L{cx-k} {cy-k/2} Z" fill="#9FC2FF"/>'
            b += f'<path d="M{cx-k} {cy-k/2} L{cx} {cy} L{cx} {cy+k} L{cx-k} {cy+k/2} Z" fill="{BLUE}"/>'
            b += f'<path d="M{cx+k} {cy-k/2} L{cx} {cy} L{cx} {cy+k} L{cx+k} {cy+k/2} Z" fill="#1A3D86"/>'
        elif s == "capsule":
            b += rect(cx - 50, cy - 100, 100, 200, 50, "url(#gSphere)", 1, None, 1, f'transform="rotate(35 {cx} {cy})"')
        elif s == "ring2":
            b += torus_ring(cx, cy, 90, 90, 22, 0) + circ(cx, cy, 36, "url(#gSphere)")
        else:
            b += circ(cx - 50, cy + 20, 50, "url(#gSphere)") + circ(cx + 50, cy - 20, 38, "url(#gSphere)") + circ(cx + 20, cy + 60, 22, "url(#gSphere)")
        b += bars(x + 24, y + 296, [180, 110], 9, 20, TXT, 0.35)
    return svg(PW, PH, b, "Tela conceitual de portfólio interativo com galeria de objetos 3D")


if __name__ == "__main__":
    OUT_SERV.mkdir(parents=True, exist_ok=True)
    OUT_PROJ.mkdir(parents=True, exist_ok=True)
    print("Soluções:")
    write(OUT_SERV / "sites-institucionais.svg", serv_institucional())
    write(OUT_SERV / "landing-pages.svg", serv_landing())
    write(OUT_SERV / "sistemas-web.svg", serv_sistemas())
    write(OUT_SERV / "identidade-digital.svg", serv_identidade())
    write(OUT_SERV / "automacao-tecnologia.svg", serv_automacao())
    print("Projetos:")
    write(OUT_PROJ / "site-devgenius.svg", proj_devgenius())
    write(OUT_PROJ / "painel-gestao.svg", proj_painel())
    write(OUT_PROJ / "landing-lancamento.svg", proj_landing())
    write(OUT_PROJ / "monitor-iot.svg", proj_iot())
    write(OUT_PROJ / "plataforma-agendamentos.svg", proj_agenda())
    write(OUT_PROJ / "galeria-3d.svg", proj_portfolio())
