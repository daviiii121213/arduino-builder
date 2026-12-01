# DevGenius — site institucional

Site institucional da **DevGenius**, em português do Brasil, feito com HTML5, CSS3 e JavaScript puro (sem frameworks e sem dependências).

Destaques:

- Hero com objeto 3D metálico **renderizado em tempo real em WebGL** (anel torcido, esfera cromada e satélites), que reage ao mouse e à rolagem, com qualidade adaptativa e versão alternativa em CSS quando o WebGL não está disponível.
- Seções: Início, Sobre nós, Soluções, Projetos, Parceiros e Contato.
- Navegação fixa com indicador da seção ativa, ocultação inteligente ao rolar e menu móvel animado (com foco preso, tecla Esc e travamento da rolagem).
- Visuais originais: mockups vetoriais das soluções e dos projetos, camadas 3D em CSS mostrando a evolução de uma ideia e um globo de conexões em canvas.
- Portfólio com filtros, cartões com inclinação 3D e apresentação expandida de cada projeto.
- Formulário com validação e mensagens de erro claras, **sem simular envio**.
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

Os sites oficiais (exactti.com, oncotime.com.br e malhaacao.com.br) não puderam ser acessados no ambiente em que o site foi construído. Por isso **nenhum logotipo foi inventado**: cada cartão mostra o nome da empresa em texto simples até o arquivo oficial ser adicionado.

Para usar o logotipo oficial:

1. Salve o arquivo (de preferência SVG ou PNG transparente) em `assets/logos/`, por exemplo `assets/logos/exact-ti.svg`.
2. No `index.html`, preencha o atributo `data-logo` do cartão: `data-logo="assets/logos/exact-ti.svg"`.
3. Se o logotipo for escuro, adicione `data-logo-bg="light"` para exibi-lo sobre uma placa clara, sem alterar suas cores.

### Formulário de contato

Sem um serviço de envio configurado, o formulário valida os dados e informa ao visitante que a mensagem **não foi enviada**, indicando o Instagram e o telefone. Para ativar o envio, informe a URL de um serviço que receba `POST` em JSON (por exemplo, Formspree ou um backend próprio) em `CONTACT_CONFIG.endpoint`, no início do `script.js`.

### Open Graph

As redes sociais exigem URL absoluta em `og:image`. Quando o site tiver domínio, troque `assets/images/og-devgenius.png` no `<head>` pelo endereço completo.

## Contato

- Telefone: 34 99500781
- Instagram: [@devgenius_tech](https://www.instagram.com/devgenius_tech/)
