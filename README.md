# DevGenius — site institucional

Site institucional da **DevGenius**, em português do Brasil, feito com HTML5, CSS3 e JavaScript puro (sem frameworks e sem dependências).

Destaques:

- Identidade visual própria, derivada do logotipo: o ponto final quadrado de "DEVGENIUS." é o único elemento gráfico recorrente. Tipografia Archivo (variável, com largura ajustável) em títulos grandes e condensados, JetBrains Mono para dados técnicos, cantos retos e linhas finas. O verde da marca aparece em botões, marcadores e detalhes, nunca em faixas inteiras.
- Ritmo por faixas: hero e rodapé no tom mais profundo (`#020B09`), "Sobre" em fundo claro, serviços e parceiros no fundo da marca (`#001B16`), landing pages e contato em painéis um pouco mais claros, projetos no tom profundo.
- Hero tipográfico, alinhado à esquerda, com objeto 3D metálico **renderizado em tempo real em WebGL** entrelaçado ao título (qualidade adaptativa, pausa fora da tela e versão em CSS sem WebGL).
- Cada seção tem uma composição diferente: "Sobre" em colunas com princípios em lista; quatro serviços numerados, com o que cada um inclui e pré-visualização fixa que acompanha a rolagem; "Landing pages" mostra a anatomia de uma página real de exemplo, com marcadores numerados ligados à explicação de cada bloco; portfólio editorial com projeto em destaque e estudos em pares desencontrados (7 + 5 colunas), cada um com objetivo e tecnologias; parceiros em linha com filetes.
- Tela de carregamento de 4 segundos com a logo, barra de progresso e porcentagem, antes da entrada do hero.
- Quatro combinações de cores, escolhidas nos círculos ao lado da logo, no menu, e lembradas pelo navegador: **Preto e verde** (padrão, paleta da marca: `#A6FF00` sobre `#001B16` e `#020B09`), **Azul e branco**, **Azul e preto** e **Branco e verde**. O fundo muda entre claro e escuro, e a cor de destaque (botões, marcadores, objeto 3D e ilustrações) muda entre azul e verde. A logo não muda com o tema.
- Interações 3D ligadas ao conteúdo:
  - o objeto do hero pode ser girado arrastando (mouse ou dedo, com inércia) ou pelas setas do teclado;
  - em "Sobre", as etapas Ideia, Design, Código e Experiência são clicáveis e destacam a camada correspondente, com uma frase sobre cada etapa;
  - no portfólio, o notebook do projeto em destaque abre sozinho quando aparece na tela e fecha quando sai dela (o botão "Ver abertura" também o fecha de novo): a tampa gira pela dobradiça até cerca de 105°, a câmera desce até a vista de frente e a tela acende com luz azul `#4285FF` (verde nos temas verdes). Feito só com CSS 3D; com "reduzir movimento" ativado, ele já aparece aberto. As durações ficam em `NB_MS` e `NB_CLOSE_MS` no `script.js`.
- Seções: Início, Sobre, Serviços, Landing pages, Projetos, Parceiros e Contato. O menu principal mostra Início, Sobre, Serviços, Projetos e Contato; o rodapé lista todas.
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
script.js                  Interações, WebGL, portfólio, formulário
assets/images/solucoes/    Ilustrações dos serviços (SVG originais)
assets/images/projetos/    Telas dos projetos exibidas em molduras de notebook (SVG originais)
assets/images/og-devgenius.png  Imagem de compartilhamento (Open Graph)
assets/icons/              Favicon e ícone para iOS
assets/logos/              Logotipos oficiais dos parceiros (ver abaixo)
assets/models/             Reservado para modelos 3D; o objeto do hero é procedural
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

### Tela de carregamento

A duração fica em `LOADER_MS` no `script.js` (4000 ms). O botão "Ver abertura", no rodapé, mostra a tela de novo e volta ao hero.

### Logotipos dos parceiros

Os logotipos oficiais fornecidos ficam em `assets/logos/` (`exact-ti.svg`, `oncotime.svg` e `malha-acao.png`). O da Malha Ação foi recortado a partir da arte oficial em alta resolução, com o fundo preto removido (PNG com transparência).

### Formulário de contato (WhatsApp)

O formulário valida os campos e abre o WhatsApp com a mensagem pronta (nome, e-mail, assunto e mensagem). O visitante confirma o envio na própria conversa. O número fica em `CONTACT_CONFIG.whatsapp`, no início do `script.js`, no formato internacional só com dígitos (`55` + DDD + número).

### Open Graph

As redes sociais exigem URL absoluta em `og:image`. Quando o site tiver domínio, troque `assets/images/og-devgenius.png` no `<head>` pelo endereço completo.

## Contato

- Telefone: 34 99500781
- Instagram: [@devgenius_tech](https://www.instagram.com/devgenius_tech/)
