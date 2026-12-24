"""Prepara um jogo de arquivo único para a página de jogos da DevGenius.

    python3 tools/patch-game.py <pixel-racer.html original> jogos/pixel-racer/index.html

O código do jogo não é alterado. O script só acrescenta, em volta dele:
  1. <!DOCTYPE html> e <html lang>, para o navegador usar o modo padrão;
  2. um link "← JOGOS" no cabeçalho, de volta para a página de jogos;
  3. o idioma do visitante (o mesmo do site: ?lang, depois a escolha salva
     'devgenius-lang', depois o idioma do navegador). Só vale na primeira
     visita: depois disso o jogo respeita o idioma escolhido no menu dele;
  4. o texto do cartão de abertura em português.
"""
import json
import sys

src, out = sys.argv[1], sys.argv[2]
html = open(src, encoding='utf-8').read()

GAME_MARK = '<script>\n'  # primeiro <script>: o do jogo, logo depois da marcação da tela
assert html.count('<div class="cabinet">') == 1 and GAME_MARK in html, 'arquivo inesperado'

# Textos do cartão de abertura: [seletor, índice, inglês original, português]
PT = {
    'spec': '6 carros &middot; 3 circuitos &middot; 3 climas &middot; nitro &middot; 3 voltas',
    'intro': 'Corrida arcade vista de cima. Escolha o carro, o circuito e o clima e encare três voltas contra cinco rivais.',
    'keys': [
        ['SETAS', 'mover nos menus / virar e acelerar'],
        ['ENTER', 'selecionar'],
        [None, 'acelerar / frear e dar ré'],  # W S: mesmas teclas
        ['SHIFT', 'nitro'],
        ['ESPAÇO', 'freio de mão (drift)'],
        ['R', 'reiniciar a corrida'],
        ['M', 'liga ou desliga o mapa do circuito'],
        ['ESC', 'menu de pausa (ajustes, sair, continuar)'],
        ['CONTROLE', 'um controle também funciona: o analógico vira e os gatilhos são os pedais'],
    ],
    'pads': [
        ['LADO ESQUERDO', 'direção: analógico, volante ou setas, em AJUSTES → DIREÇÃO'],
        ['ACELERADOR', 'segure para acelerar'],
        ['FREIO', 'freia e depois dá ré'],
        ['RAIO', 'nitro'],
        ['DERRAPAR', 'freio de mão (drift)'],
        ['II', 'menu de pausa, no canto superior direito'],
        ['TOQUE', 'escolhe nos menus; vire o celular de lado para correr'],
    ],
    'go': 'TOQUE OU APERTE UMA TECLA PARA COMEÇAR',
}

helper = '''<script>
  /* DevGenius: idioma inicial do jogo e texto do cartão de abertura. */
  (function () {
    var lang = 'pt';
    try {
      var q = new URLSearchParams(location.search).get('lang');
      var saved = localStorage.getItem('devgenius-lang');
      var pick = q || saved || (navigator.language || 'pt');
      lang = /^pt/i.test(pick) ? 'pt' : 'en';
      if (!localStorage.getItem('pixel-racer.settings')) {
        localStorage.setItem('pixel-racer.settings', JSON.stringify({ language: lang }));
      } else {
        var s = JSON.parse(localStorage.getItem('pixel-racer.settings') || '{}');
        if (s.language === 'en' || s.language === 'pt') lang = s.language;
      }
    } catch (e) { /* armazenamento bloqueado: segue em português */ }
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.querySelectorAll('[data-dg-back]').forEach(function (a) {
      a.textContent = lang === 'pt' ? '\\u2190 JOGOS' : '\\u2190 GAMES';
      a.href = '../?lang=' + lang;
      a.setAttribute('aria-label', lang === 'pt' ? 'Voltar para a página de jogos' : 'Back to the games page');
    });
    if (lang !== 'pt') return;
    var T = __PT__;
    var $ = function (s) { return document.querySelector(s); };
    $('.spec').innerHTML = T.spec;
    $('.card p').textContent = T.intro;
    $('.go').textContent = T.go;
    function fill(list, rows) {
      var dts = list.querySelectorAll('dt'), dds = list.querySelectorAll('dd');
      rows.forEach(function (r, i) {
        if (!r || !dts[i]) return;
        if (r[0] && dts[i].children.length === 1) dts[i].firstElementChild.textContent = r[0];
        dds[i].textContent = r[1];
      });
    }
    var lists = document.querySelectorAll('.card dl');
    fill(lists[0], T.keys);
    fill(lists[1], T.pads);
  })();
</script>
'''.replace('__PT__', json.dumps(PT, ensure_ascii=False))

back_css = '''<style>
  /* DevGenius: link de volta para a página de jogos */
  .dg-back { font-family: var(--display); font-size: 9px; letter-spacing: .08em; color: var(--dim); text-decoration: none; padding: 6px 0; }
  .dg-back:hover, .dg-back:focus-visible { color: var(--bone); }
  .dg-back:focus-visible { outline: 2px solid var(--kerb); outline-offset: 3px; }
</style>
'''

html = '<!DOCTYPE html>\n<html lang="pt-BR">\n' + html
html = html.replace('<div class="cabinet">\n  <header>\n',
                    '<div class="cabinet">\n  <header>\n    <a class="dg-back" href="../" data-dg-back>\u2190 JOGOS</a>\n', 1)
assert 'data-dg-back' in html, 'cabeçalho não encontrado'
html = html.replace('<div class="cabinet">', back_css + '<div class="cabinet">', 1)
i = html.index(GAME_MARK, html.index('<div class="cabinet">'))
html = html[:i] + helper + '\n' + html[i:]

open(out, 'w', encoding='utf-8').write(html)
print('ok', out, len(html))
