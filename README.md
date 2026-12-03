# DevGenius — site institucional

Site institucional da **DevGenius**, em português do Brasil, feito com HTML5, CSS3 e JavaScript puro (sem frameworks e sem dependências).

Destaques:

- Identidade visual própria, derivada do logotipo: o ponto final azul de "DEVGENIUS." é o único elemento gráfico recorrente. Tipografia Archivo (variável, com largura ajustável) em títulos grandes e condensados, JetBrains Mono para dados técnicos, cantos retos, linhas finas e azul chapado, sem gradientes decorativos.
- Ritmo por faixas de cor: hero escuro, "Sobre nós" em fundo claro, soluções, projetos e parceiros em fundo escuro, contato em faixa azul e rodapé com a marca em grande escala.
- Hero tipográfico, alinhado à esquerda, com objeto 3D metálico **renderizado em tempo real em WebGL** entrelaçado ao título (qualidade adaptativa, pausa fora da tela e versão em CSS sem WebGL).
- Cada seção tem uma composição diferente: história em colunas com valores em lista, soluções em lista com pré-visualização fixa que acompanha a rolagem, portfólio editorial com projeto em destaque e conceitos desencontrados, parceiros em linha com filetes.
- Seções: Início, Sobre nós, Soluções, Projetos, Parceiros e Contato.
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
assets/images/solucoes/    Ilustrações das 5 soluções (SVG originais)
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

### Logotipos dos parceiros

Os logotipos oficiais fornecidos ficam em `assets/logos/` (`exact-ti.svg`, `oncotime.svg` e `malha-acao.png`). O da Malha Ação foi recortado de uma imagem pequena (102 × 50 px), removendo o fundo; para mais nitidez, substitua `malha-acao.png` por um arquivo oficial em alta resolução ou SVG com o mesmo nome.

### Formulário de contato (WhatsApp)

O formulário valida os campos e abre o WhatsApp com a mensagem pronta (nome, e-mail, assunto e mensagem). O visitante confirma o envio na própria conversa. O número fica em `CONTACT_CONFIG.whatsapp`, no início do `script.js`, no formato internacional só com dígitos (`55` + DDD + número).

### Open Graph

As redes sociais exigem URL absoluta em `og:image`. Quando o site tiver domínio, troque `assets/images/og-devgenius.png` no `<head>` pelo endereço completo.

## Contato

- Telefone: 34 99500781
- Instagram: [@devgenius_tech](https://www.instagram.com/devgenius_tech/)
