# DevGenius — site institucional

Site institucional da **DevGenius**, em português do Brasil, feito com HTML5, CSS3 e JavaScript puro, sem frameworks. A única biblioteca é o **Three.js** (r187), incluído no próprio projeto em `vendor/` e carregado de forma assíncrona para os objetos 3D.

Destaques:

- Identidade visual própria, derivada do logotipo: o ponto final quadrado de "DEVGENIUS." é o único elemento gráfico recorrente. Tipografia Archivo (variável, com largura ajustável) em títulos grandes e condensados, JetBrains Mono para dados técnicos, cantos retos e linhas finas. O verde da marca aparece em botões, marcadores e detalhes, nunca em faixas inteiras.
- Ritmo por faixas: hero e rodapé no tom mais profundo (`#020B09`), "Sobre" em fundo claro, serviços e parceiros no fundo da marca (`#001B16`), landing pages e contato em painéis um pouco mais claros, projetos no tom profundo.
- Hero tipográfico, alinhado à esquerda, com objeto 3D **renderizado em tempo real com Three.js** entrelaçado ao título: anel cromado torcido (geometria própria), esfera de vidro com núcleo luminoso, satélites em órbita e poeira de luz em profundidade. Materiais físicos (metal, vidro com transmissão e verniz) iluminados por um estúdio procedural com caixas de luz e faixas na cor do tema. Reage ao mouse, gira arrastando (com inércia) ou pelas setas do teclado e acompanha a rolagem.
- Serviços com **apresentações 3D interativas**: camadas de vidro que se abrem (sites), celular com botão de ação e onda de clique (landing pages), painel com gráfico de barras, medidor e linha (plataformas) e placa com microcontrolador ligada a sensor, nuvem e painel por onde correm pulsos de dados (automações). Troca conforme o serviço em foco, dá para girar arrastando e, no celular, o palco fica preso no topo enquanto a lista passa.
- Desempenho do 3D: um único laço de animação, desenho só quando a cena está na tela e a aba visível, resolução limitada e reduzida sozinha se os quadros ficarem lentos (o vidro vira translúcido simples em aparelhos fracos), cena dos serviços criada só quando a seção se aproxima. Sem WebGL, as versões em CSS/SVG aparecem no lugar.
- Seção **Processo**: cinco etapas (Conversa, Planejamento, Design, Código, No ar) numa trilha que acende com a rolagem, percorrida pelo ponto quadrado da marca. No celular, a trilha é vertical.
- Cada seção tem uma composição diferente: "Sobre" em colunas com princípios em lista; quatro serviços numerados, com o que cada um inclui e pré-visualização fixa que acompanha a rolagem; "Landing pages" mostra a anatomia de uma página real de exemplo, com marcadores numerados ligados à explicação de cada bloco; portfólio editorial com projeto em destaque e estudos em pares desencontrados (7 + 5 colunas), cada um com objetivo e tecnologias; parceiros em linha com filetes.
- Abertura em vídeo (teaser de 5 s, 16:9 no computador e 9:16 no celular) que termina no enquadramento do hero e some em fade, com botões "Ativar som" e "Pular abertura" (ou Esc). Toca sempre que o site carrega; com movimento reduzido, economia de dados ou se o vídeo não começar a tocar em 2,5 s, entra a tela de carregamento.
- Tela de carregamento com a logo, barra de progresso e porcentagem real: termina quando a cena 3D está pronta (mínimo de 1,6 s e máximo de 4,5 s).
- Quatro combinações de cores, escolhidas nos círculos ao lado da logo, no menu, e lembradas pelo navegador: **Preto e verde** (padrão, paleta da marca: `#A6FF00` sobre `#001B16` e `#020B09`), **Azul e branco**, **Azul e preto** e **Branco e verde**. O fundo muda entre claro e escuro, e a cor de destaque (botões, marcadores, objeto 3D e ilustrações) muda entre azul e verde. A logo não muda com o tema.
- Interações 3D ligadas ao conteúdo:
  - o objeto do hero pode ser girado arrastando (mouse ou dedo, com inércia) ou pelas setas do teclado;
  - em "Sobre", as etapas Ideia, Design, Código e Experiência são clicáveis e destacam a camada correspondente, com uma frase sobre cada etapa;
  - no portfólio, o notebook do projeto em destaque abre sozinho quando aparece na tela e fecha quando sai dela (o botão "Ver abertura" também o fecha de novo): a tampa gira pela dobradiça até cerca de 105°, a câmera desce até a vista de frente e a tela acende com luz azul `#4285FF` (verde nos temas verdes). Feito só com CSS 3D; com "reduzir movimento" ativado, ele já aparece aberto. As durações ficam em `NB_MS` e `NB_CLOSE_MS` no `script.js`.
- Seções: Início, Sobre, Serviços, Landing pages, Processo, Projetos, Parceiros e Contato. O menu principal mostra Início, Sobre, Serviços, Processo, Projetos e Contato; o rodapé lista todas.
- Projetos com inclinação 3D e reflexo de luz que seguem o mouse.
- Depoimentos: a seção não existe de propósito. Entra só quando houver depoimentos reais de clientes, com autorização.
- SEO: título e descrição revisados, Open Graph com imagem atualizada e dados estruturados (`ProfessionalService`) com telefone e Instagram.
- Navegação fixa com indicador da seção ativa, ocultação ao rolar e menu móvel (foco preso, tecla Esc e travamento da rolagem).
- Portfólio com filtros e apresentação expandida de cada projeto.
- Formulário com validação que abre o WhatsApp com a mensagem pronta.
- Respeita `prefers-reduced-motion`, funciona pelo teclado, tem foco visível e não gera rolagem horizontal entre 360 px e telas largas.

## Como rodar localmente

O site é estático. Basta abrir o `index.html` no navegador, mas recomendamos um servidor local (alguns navegadores restringem recursos em `file://`):

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Estrutura

```
index.html                 Página única com todas as seções
style.css                  Estilos (tokens, layout, animações, responsividade)
script.js                  Interações, portfólio, processo, formulário, tela de carregamento
scene3d.js                 Cenas 3D (Three.js): hero e apresentações dos serviços
vendor/three.min.js        Three.js r187 (subconjunto minificado, licença MIT em vendor/three.LICENSE.txt)
assets/images/solucoes/    Ilustrações dos serviços (SVG originais)
assets/images/projetos/    Telas dos projetos exibidas em molduras de notebook (SVG originais)
assets/images/og-devgenius.png  Imagem de compartilhamento (Open Graph)
assets/icons/              Favicon e ícone para iOS
assets/logos/              Logotipos oficiais dos parceiros (ver abaixo)
assets/models/             Reservado para modelos 3D; os objetos atuais são procedurais (scene3d.js)
tools/generate-images.py   Gerador das ilustrações SVG (python3 tools/generate-images.py)
```

## Como atualizar

### Projetos

Edite a lista `PROJECTS` no início do `script.js`. Cada projeto tem título, categoria (`sites`, `sistemas` ou `especiais`), status (`real` ou `conceito`), imagem, textos, tecnologias e `url`. O botão "Visitar projeto publicado" só aparece quando `url` é preenchida.

Os projetos marcados como **Conceito** são estudos de demonstração. Eles não representam trabalhos entregues a clientes, e o site informa isso ao visitante. Ao publicar trabalhos reais, substitua-os ou mude o status para `real`.

### Logo da DevGenius

A logo fica em `assets/logos/devgenius-logo.svg` (com o quadrado preto, usada na navegação, na tela de carregamento e no favicon) e `assets/logos/devgenius-mark.svg` (só o símbolo verde, fundo transparente).

### Cores do site (temas)

Os temas são definidos no início do `style.css`, pelo atributo `data-theme` da tag `<html>` (`blue-dark`, `blue-light`, `green-dark`, `green-light`). A escolha do visitante fica salva no `localStorage` (`devgenius-tema`). Nos temas claros, o destaque usado como texto recebe um tom mais escuro da mesma cor para manter a leitura.

### Objetos 3D

Tudo fica em `scene3d.js`. O hero está em `createHero()` e as apresentações dos serviços em `createServices()`, uma por bloco (`01 Sites` a `04 Automações`). As cores vêm do tema (`--blue` no CSS), então trocar a paleta muda também os objetos. O Three.js em `vendor/` é um recorte só com o que o site usa; para usar outra classe do Three.js, gere o arquivo de novo incluindo a exportação dela.

### Idioma (português e inglês)

O HTML é escrito em português. O `i18n.js` traduz a página para inglês com o dicionário `EN` (texto em português → inglês), inclusive o que o `script.js` monta depois. O idioma vem de `?lang=en`/`?lang=pt` no endereço, da última escolha salva ou do idioma do navegador (português → pt, outro → en). O botão PT/EN fica no menu, no menu móvel e no rodapé. Ao mudar um texto no HTML, atualize a chave no `i18n.js`.

### Depoimentos

A seção só aparece quando a lista `TESTIMONIALS` (no `script.js`) tem itens. Use apenas relatos reais, com autorização. Campos: nome, cargo, empresa, texto, trecho em destaque, versão em inglês aprovada (opcional), projeto, foto (opcional), onde foi escrito, link do original e data. O modelo de mensagem para pedir depoimentos está em `docs/pedido-de-depoimento.md`.

### Formulário por e-mail e estatísticas

- `CONTACT_CONFIG.formEndpoint`: cole o endereço do formulário do Formspree (grátis) para receber as mensagens por e-mail. Vazio, o formulário abre o WhatsApp como antes.
- `ANALYTICS_CONFIG`: cole o id do site no Umami Cloud (grátis) ou o domínio no Plausible. Vazio, nada é carregado. Eventos: whatsapp, contato, formulario, projeto, abertura-pulada e idioma. Nenhum dos dois usa cookies.
- O botão fixo "Conversar no WhatsApp" aparece no celular e no tablet depois do hero e some na área de contato.

### Abertura em vídeo

Os vídeos ficam em `assets/video/` (`teaser-pc.mp4` 1280×720 e `teaser-mobile.mp4` 720×1280, H.264 + AAC, com `-movflags +faststart`). O formato é escolhido pela proporção da tela. Os tempos ficam em `TEASER_START_MS`, `TEASER_HOLD_MS` (espera extra pela cena 3D no último quadro) e `TEASER_MAX_MS` no `script.js`. O botão "Ver abertura", no rodapé, toca o teaser de novo.

### Tela de carregamento

As durações mínima e máxima ficam em `LOADER_MIN_MS` e `LOADER_MAX_MS` no `script.js`. O botão "Ver abertura", no rodapé, mostra a tela de novo e volta ao hero.

### Logotipos dos parceiros

Os logotipos oficiais fornecidos ficam em `assets/logos/` (`exact-ti.svg`, `oncotime.svg` e `malha-acao.png`). O da Malha Ação foi recortado a partir da arte oficial em alta resolução, com o fundo preto removido (PNG com transparência).

### Formulário de contato (WhatsApp)

O formulário valida os campos e abre o WhatsApp com a mensagem pronta (nome, e-mail, assunto e mensagem). O visitante confirma o envio na própria conversa. O número fica em `CONTACT_CONFIG.whatsapp`, no início do `script.js`, no formato internacional só com dígitos (`55` + DDD + número).

### Open Graph

As redes sociais exigem URL absoluta em `og:image`. Quando o site tiver domínio, troque `assets/images/og-devgenius.png` no `<head>` pelo endereço completo.

## Contato

- Telefone: 34 99500781
- Instagram: [@devgenius_tech](https://www.instagram.com/devgenius_tech/)

## Jogos

O botão **Jogar** do rodapé abre `jogos/` em outra aba, no idioma em que o site está (`?lang=pt` ou `?lang=en`).

- `jogos/index.html`: página com os cards dos jogos. Para um jogo novo, copie o `<article class="game">` e troque título, texto, capa e link.
- `jogos/pixel-racer/index.html`: o Pixel Racer em arquivo único. É o `dist/pixel-racer.html` do projeto do jogo (`npm run build:standalone`), preparado com:

  ```bash
  python3 tools/patch-game.py caminho/para/pixel-racer.html jogos/pixel-racer/index.html
  ```

  O script não altera o código do jogo: só acrescenta o cabeçalho HTML, o link "← Jogos", o idioma inicial (o mesmo do site, apenas na primeira visita) e o texto do cartão de abertura em português.
- `jogos/pixel-racer/capa.jpg`: captura de uma corrida, usada no card.
