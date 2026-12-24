/* ==========================================================================
   DevGenius — idioma do site (português ou inglês)

   O HTML é escrito em português. Em inglês, este arquivo troca cada texto
   pela tradução do dicionário EN (texto em português → texto em inglês),
   inclusive o que o script.js monta depois (portfólio, mensagens).

   Escolha do idioma, nesta ordem:
     1. ?lang=en ou ?lang=pt no endereço (também fica salvo);
     2. a última escolha salva no navegador;
     3. o idioma do navegador (português → pt; qualquer outro → en).

   Para mudar um texto do site: altere o português no HTML/script.js e a
   chave correspondente aqui. Texto sem tradução continua em português.
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'devgenius-lang';

  function pick() {
    var q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { /* navegador antigo */ }
    if (q === 'en' || q === 'pt') {
      try { localStorage.setItem(KEY, q); } catch (e) { /* modo privado */ }
      return q;
    }
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'en' || saved === 'pt') return saved;
    } catch (e) { /* modo privado */ }
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'pt';
    return /^pt\b/i.test(nav) ? 'pt' : 'en';
  }

  var lang = pick();
  window.DG_LANG = lang;
  window.DG_T = function (s) { return s; };

  // Botões de idioma: sempre apontam para o outro idioma.
  function setSwitches() {
    var other = lang === 'en' ? 'pt' : 'en';
    var els = document.querySelectorAll('[data-lang-switch]');
    for (var i = 0; i < els.length; i++) {
      var a = els[i];
      a.textContent = other.toUpperCase();
      a.setAttribute('href', '?lang=' + other + location.hash);
      a.setAttribute('hreflang', other === 'pt' ? 'pt-BR' : 'en');
      a.setAttribute('lang', other === 'pt' ? 'pt-BR' : 'en');
      a.setAttribute('aria-label', other === 'pt' ? 'Ler o site em português' : 'Read this site in English');
    }
  }

  if (lang !== 'en') { setSwitches(); return; }

  var EN = {
    // Cabeçalho, abertura e navegação
    'DevGenius | Sites, landing pages, plataformas e automações': 'DevGenius | Websites, landing pages, platforms and automation',
    'A DevGenius desenvolve sites, landing pages, plataformas digitais e automações sob medida, com design próprio, código leve e atendimento direto pelo WhatsApp.':
      'DevGenius builds custom websites, landing pages, digital platforms and automation, with original design, lightweight code and direct support over WhatsApp.',
    'DevGenius | Tecnologia que transforma ideias em soluções reais': 'DevGenius | Technology that turns ideas into real solutions',
    'Sites, landing pages, plataformas digitais e automações desenvolvidos sob medida.': 'Custom-built websites, landing pages, digital platforms and automation.',
    'DevGenius: anel metálico em 3D ao lado do título Tecnologia que transforma ideias em soluções reais':
      'DevGenius: 3D metallic ring next to the headline Technology that turns ideas into real solutions',
    'Abertura em vídeo da DevGenius': 'DevGenius video intro',
    'Ativar som': 'Turn sound on',
    'Som ligado': 'Sound on',
    'Pular abertura': 'Skip intro',
    'Carregando o site da DevGenius': 'Loading the DevGenius website',
    'Pular para o conteúdo': 'Skip to content',
    'DevGenius, voltar ao início': 'DevGenius, back to the top',
    'Cores do site': 'Site colors',
    'Preto e verde': 'Black and green',
    'Azul e branco': 'Blue and white',
    'Azul e preto': 'Blue and black',
    'Branco e verde': 'White and green',
    'Navegação principal': 'Main navigation',
    'Início': 'Home',
    'Sobre': 'About',
    'Serviços': 'Services',
    'Processo': 'Process',
    'Projetos': 'Projects',
    'Contato': 'Contact',
    'Parceiros': 'Partners',
    'Depoimentos': 'Testimonials',
    'Fale com a DevGenius': 'Talk to DevGenius',
    'Abrir menu': 'Open menu',
    'Fechar menu': 'Close menu',
    'Menu móvel': 'Mobile menu',

    // Hero
    'Sites, plataformas digitais e automação': 'Websites, digital platforms and automation',
    'Anel metálico torcido em 3D em volta de uma esfera de vidro com núcleo luminoso. Arraste ou use as setas do teclado para girar.':
      'Twisted 3D metallic ring around a glass sphere with a glowing core. Drag or use the arrow keys to rotate.',
    'Arraste para girar': 'Drag to rotate',
    'Tecnologia que': 'Technology that',
    'transforma ideias': 'turns ideas',
    'em soluções': 'into real',
    'reais.': 'solutions.',
    'Desenvolvemos experiências digitais, plataformas e soluções inteligentes para transformar projetos em realidade.':
      'We build digital experiences, platforms and smart solutions that turn projects into reality.',
    'Conheça nossos projetos': 'See our projects',

    // Sobre
    'Design e código feitos lado a lado, do primeiro rascunho ao site no ar.': 'Design and code made side by side, from the first sketch to the live site.',
    'Ideia': 'Idea',
    'Código': 'Code',
    'Experiência': 'Experience',
    'Toque em uma etapa para destacar a camada.': 'Tap a stage to highlight its layer.',
    'Ideia: tudo começa entendendo o objetivo, o público e o que precisa ser resolvido.':
      'Idea: it all starts by understanding the goal, the audience and what needs to be solved.',
    'Design: a ideia ganha forma, com estrutura, identidade visual e a experiência de quem vai usar.':
      'Design: the idea takes shape, with structure, visual identity and the experience of the people who will use it.',
    'Código: desenvolvemos com tecnologia atual, foco em desempenho e base para crescer.':
      'Code: we build with current technology, a focus on performance and a foundation to grow.',
    'Experiência: o resultado é um produto no ar, que representa a marca e conecta pessoas.':
      'Experience: the result is a live product that represents the brand and connects people.',
    'A DevGenius cria sites, plataformas e automações para pessoas e empresas que querem uma presença digital feita sob medida.':
      'DevGenius creates websites, platforms and automation for people and companies who want a tailor-made digital presence.',
    'Começou com a curiosidade por tecnologia e virou trabalho. Hoje desenhamos as telas, escrevemos o código e colocamos o projeto no ar, sem partir de templates prontos.':
      'It started as curiosity about technology and became our work. Today we design the screens, write the code and put the project online, without starting from ready-made templates.',
    'Antes de abrir o editor, entendemos o que o projeto precisa resolver e para quem. A partir daí, cada decisão de layout, texto e tecnologia é tomada em função disso.':
      'Before opening the editor, we understand what the project needs to solve and for whom. From there, every decision about layout, copy and technology follows from that.',
    'Também gostamos de experimentar. Eletrônica, automação e 3D no navegador fazem parte do que estudamos e aplicamos, como você pode ver neste próprio site.':
      'We also like to experiment. Electronics, automation and 3D in the browser are part of what we study and apply, as you can see on this very site.',
    'Clareza': 'Clarity',
    'Texto direto e navegação que não faz ninguém procurar o que precisa.': 'Straightforward copy and navigation that never makes anyone hunt for what they need.',
    'Leveza': 'Lightness',
    'Páginas enxutas, que abrem rápido também no celular.': 'Lean pages that load fast, on phones too.',
    'Cuidado': 'Care',
    'Acessibilidade e detalhes revisados antes de cada entrega.': 'Accessibility and details reviewed before every delivery.',

    // Serviços
    'Quatro frentes, um mesmo cuidado.': 'Four fronts, the same care.',
    'Do site que apresenta a empresa à automação que tira uma tarefa repetitiva do caminho. Cada projeto começa pelo problema que precisa resolver, não pela ferramenta.':
      'From the website that presents the company to the automation that takes a repetitive task off your plate. Every project starts from the problem it needs to solve, not from the tool.',
    'Desenvolvimento de Sites': 'Website Development',
    'Criação de sites modernos, responsivos e personalizados.': 'Modern, responsive, custom-made websites.',
    'Layout próprio, sem template': 'Original layout, no templates',
    'Adaptado a celular, tablet e desktop': 'Adapted to phone, tablet and desktop',
    'Estrutura preparada para o Google': 'Structure ready for Google',
    'Mockup de site institucional em um navegador, com cabeçalho, chamada principal e blocos de serviços':
      'Mockup of a company website in a browser, with header, main call to action and service blocks',
    'Páginas estratégicas para apresentação de produtos e serviços.': 'Strategic pages to present products and services.',
    'Um objetivo claro por página': 'One clear goal per page',
    'Contato por WhatsApp ou formulário': 'Contact via WhatsApp or form',
    'Carregamento rápido': 'Fast loading',
    'Mockup de landing page com produto em destaque, botão de chamada para ação e formulário em um celular':
      'Mockup of a landing page with a featured product, call-to-action button and form on a phone',
    'Plataformas Digitais': 'Digital Platforms',
    'Desenvolvimento de sistemas e experiências digitais.': 'Development of systems and digital experiences.',
    'Painéis e áreas administrativas': 'Dashboards and admin areas',
    'Cadastros, login e permissões': 'Sign-ups, login and permissions',
    'Integração com outros sistemas': 'Integration with other systems',
    'Interface de sistema web com painel administrativo, indicadores e gráficos': 'Web system interface with admin dashboard, metrics and charts',
    'Automações': 'Automation',
    'Soluções para simplificar processos e aumentar a eficiência.': 'Solutions that simplify processes and increase efficiency.',
    'Integração entre sistemas': 'Integration between systems',
    'Eletrônica e microcontroladores': 'Electronics and microcontrollers',
    'Tarefas repetitivas que rodam sozinhas': 'Repetitive tasks that run on their own',
    'Placa eletrônica com microcontrolador conectada a sensor, atuador, nuvem e painel':
      'Electronic board with a microcontroller connected to a sensor, actuator, cloud and dashboard',

    // Landing pages
    'Uma página com um único trabalho.': 'One page with a single job.',
    'Landing page é a página que recebe quem clicou em um anúncio, post ou link. Ela tem um objetivo só, e cada bloco existe para levar até ele. Veja como montamos uma.':
      'A landing page is the page that welcomes people who clicked an ad, a post or a link. It has a single goal, and every block exists to lead to it. Here is how we build one.',
    'aura-lancamento.exemplo': 'aura-launch.example',
    'Exemplo de landing page de lançamento de produto, com título, produto em destaque, contagem regressiva e botão Reservar agora':
      'Example of a product launch landing page, with headline, featured product, countdown and a Reserve now button',
    'Destacar: Título e proposta': 'Highlight: Headline and promise',
    'Destacar: Produto em destaque': 'Highlight: Featured product',
    'Destacar: Motivo para agir agora': 'Highlight: Reason to act now',
    'Destacar: Chamada para ação': 'Highlight: Call to action',
    'Estudo de interface criado pela DevGenius. A marca Aura é fictícia.': 'Interface study created by DevGenius. The Aura brand is fictional.',
    'Título e proposta': 'Headline and promise',
    'A primeira frase diz o que é e para quem. Quem chega entende em poucos segundos se está no lugar certo.':
      'The first sentence says what it is and who it is for. Visitors understand within seconds whether they are in the right place.',
    'Produto em destaque': 'Featured product',
    'A imagem mostra o que está sendo oferecido, sem banco de imagens genérico. É a prova visual da promessa.':
      'The image shows what is being offered, with no generic stock photos. It is the visual proof of the promise.',
    'Motivo para agir agora': 'Reason to act now',
    'Prazo, vagas ou condição especial. Só entra quando é verdade, e dá contexto para a decisão.':
      'A deadline, limited spots or a special offer. It is only used when true, and gives context to the decision.',
    'Chamada para ação': 'Call to action',
    'Um botão, uma ação. Ele aparece sem precisar rolar e se repete onde fizer sentido.':
      'One button, one action. It is visible without scrolling and repeats where it makes sense.',
    'Foco': 'Focus',
    'Sem menus que levam para longe. Quem chega tem um caminho só.': 'No menus that lead away. Visitors have a single path.',
    'Velocidade': 'Speed',
    'Página leve, pensada primeiro para o celular.': 'A lightweight page, designed mobile-first.',
    'Contato direto': 'Direct contact',
    'WhatsApp ou formulário ligados ao botão principal.': 'WhatsApp or a form connected to the main button.',
    'Ajuste contínuo': 'Continuous tuning',
    'Textos e blocos fáceis de trocar conforme a campanha muda.': 'Copy and blocks that are easy to change as the campaign evolves.',

    // Processo
    'Do primeiro contato ao projeto no ar.': 'From first contact to a live project.',
    'O mesmo caminho em todo projeto, do tamanho que ele pedir. Você acompanha cada etapa e sabe o que vem a seguir.':
      'The same path for every project, scaled to what it needs. You follow every stage and always know what comes next.',
    'Conversa': 'Conversation',
    'Você conta a ideia pelo WhatsApp. Entendemos o objetivo, o público e o prazo antes de qualquer tela.':
      'You tell us your idea over WhatsApp. We understand the goal, the audience and the deadline before any screen.',
    'Planejamento': 'Planning',
    'Definimos as páginas, o conteúdo e o caminho de quem vai usar. É aqui que o projeto ganha forma no papel.':
      'We define the pages, the content and the user journey. This is where the project takes shape on paper.',
    'O layout é desenhado para o seu projeto, sem template, e ajustado com você antes de virar código.':
      'The layout is designed for your project, without templates, and refined with you before it becomes code.',
    'Desenvolvemos com código leve e responsivo, testado no celular, no tablet e no computador.':
      'We build with lightweight, responsive code, tested on phones, tablets and computers.',
    'No ar': 'Live',
    'Colocamos o projeto no ar e seguimos por perto nos primeiros ajustes.': 'We put the project online and stay close for the first adjustments.',

    // Projetos
    'Trabalho real e estudos de interface.': 'Real work and interface studies.',
    'O site da DevGenius abre a lista. Os demais são estudos criados pela equipe para mostrar, na prática, o tipo de interface que desenvolvemos. Clique em um projeto para ver objetivo, funcionalidades e tecnologias.':
      'The DevGenius website opens the list. The others are studies created by the team to show, in practice, the kind of interface we build. Click a project to see its goal, features and technologies.',
    'Filtrar projetos por categoria': 'Filter projects by category',
    'Todos': 'All',
    'Sites': 'Websites',
    'Sistemas': 'Systems',
    'Projetos Especiais': 'Special Projects',
    'Ative o JavaScript para visualizar o portfólio interativo.': 'Enable JavaScript to view the interactive portfolio.',
    'Projetos marcados como': 'Projects marked as',
    'Conceito': 'Concept',
    'são estudos de demonstração criados pela DevGenius para apresentar capacidades técnicas. Eles não representam trabalhos entregues a clientes.':
      'are demonstration studies created by DevGenius to show technical capabilities. They do not represent work delivered to clients.',
    'Projeto DevGenius': 'DevGenius project',
    'Ver detalhes': 'View details',
    'Visitar projeto publicado': 'Visit the live project',
    'Projeto conceitual criado para demonstração. Não há versão publicada.': 'Concept project created for demonstration. There is no live version.',
    'Ver este site desde o início': 'See this site from the start',
    'Fechar detalhes do projeto': 'Close project details',
    'Destaques': 'Highlights',
    'Tecnologias': 'Technologies',

    'Site institucional DevGenius': 'DevGenius company website',
    'Tela do site da DevGenius com título em destaque e anel 3D cromado': 'DevGenius website screen with a prominent headline and a chrome 3D ring',
    'O site que você está navegando: uma identidade digital imersiva com objeto 3D renderizado em tempo real.':
      'The site you are browsing: an immersive digital identity with a 3D object rendered in real time.',
    'Projeto da própria DevGenius para apresentar a marca, a história, as soluções e os parceiros. Foi construído com HTML, CSS e JavaScript puros, sem frameworks, com Three.js para os objetos 3D, priorizando desempenho, acessibilidade e uma experiência visual marcante.':
      'DevGenius’s own project to present the brand, its story, its solutions and its partners. It was built with plain HTML, CSS and JavaScript, no frameworks, with Three.js for the 3D objects, prioritizing performance, accessibility and a striking visual experience.',
    'Objetos 3D com metal e vidro renderizados em tempo real, que reagem ao mouse e giram ao arrastar':
      'Metal and glass 3D objects rendered in real time that react to the mouse and rotate when dragged',
    'Navegação com indicação da seção ativa e menu móvel animado': 'Navigation that shows the active section, plus an animated mobile menu',
    'Animações que respeitam a preferência de movimento reduzido': 'Animations that respect the reduced-motion preference',
    'Layout responsivo pensado para celular, tablet e desktop': 'Responsive layout designed for phone, tablet and desktop',

    'Painel de gestão inteligente': 'Smart management dashboard',
    'Tela conceitual de painel administrativo com indicadores, gráfico de desempenho e metas': 'Concept screen of an admin dashboard with metrics, a performance chart and goals',
    'Estudo de painel administrativo com indicadores, gráficos e metas em uma interface clara.': 'Study of an admin dashboard with metrics, charts and goals in a clear interface.',
    'Conceito de sistema web para acompanhar indicadores de um negócio em um só lugar. Os números exibidos na tela são fictícios e servem apenas para demonstrar a organização da interface.':
      'Concept of a web system to track a business’s metrics in one place. The numbers on screen are fictional and only demonstrate how the interface is organized.',
    'Cartões de indicadores com tendência resumida': 'Metric cards with a trend summary',
    'Gráficos de desempenho, metas e canais': 'Performance, goal and channel charts',
    'Navegação lateral para módulos do sistema': 'Side navigation for system modules',
    'Visualização de dados': 'Data visualization',

    'Landing page de lançamento': 'Launch landing page',
    'Tela conceitual de landing page de produto com contagem regressiva e botão de reserva': 'Concept screen of a product landing page with a countdown and a reserve button',
    'Estudo de página de campanha com produto em destaque, contagem regressiva e chamada para ação.': 'Study of a campaign page with a featured product, countdown and call to action.',
    'Conceito de landing page para divulgar o lançamento de um produto fictício, com foco em uma única ação: a reserva. A marca e o produto exibidos foram criados apenas para esta demonstração.':
      'Concept of a landing page announcing the launch of a fictional product, focused on a single action: the reservation. The brand and product shown were created only for this demonstration.',
    'Hierarquia visual direcionada para a conversão': 'Visual hierarchy aimed at conversion',
    'Contagem regressiva e chamada para ação em destaque': 'Prominent countdown and call to action',
    'Composição de produto com iluminação e profundidade': 'Product composition with lighting and depth',

    'Monitor IoT com microcontrolador': 'IoT monitor with microcontroller',
    'Tela conceitual de monitoramento com medidores de temperatura, umidade e luminosidade': 'Concept monitoring screen with temperature, humidity and light gauges',
    'Estudo que une eletrônica e web: leituras de sensores exibidas em um painel em tempo real.': 'A study that brings electronics and the web together: sensor readings shown on a real-time dashboard.',
    'Conceito de integração entre uma placa microcontrolada com sensores e uma interface web para acompanhar leituras e acionar dispositivos. As leituras exibidas na tela são ilustrativas.':
      'Concept of an integration between a microcontroller board with sensors and a web interface to follow readings and control devices. The readings on screen are illustrative.',
    'Medidores de temperatura, umidade e luminosidade': 'Temperature, humidity and light gauges',
    'Lista de dispositivos com estado ligado ou desligado': 'Device list with on/off status',
    'Gráfico contínuo de leituras dos sensores': 'Continuous chart of sensor readings',
    'Microcontroladores': 'Microcontrollers',
    'Sensores': 'Sensors',
    'Automação': 'Automation',

    'Plataforma de agendamentos': 'Scheduling platform',
    'Tela conceitual de calendário mensal com compromissos e lista de próximos horários': 'Concept screen of a monthly calendar with appointments and a list of upcoming slots',
    'Estudo de sistema para organizar horários com calendário mensal e próximos compromissos.': 'Study of a system to organize schedules with a monthly calendar and upcoming appointments.',
    'Conceito de ferramenta digital para negócios que trabalham com horários marcados. O calendário e os compromissos são exemplos criados para demonstrar a interface.':
      'Concept of a digital tool for businesses that work by appointment. The calendar and appointments are examples created to demonstrate the interface.',
    'Visão mensal com compromissos por categoria': 'Monthly view with appointments by category',
    'Lista lateral com os próximos atendimentos': 'Side list with upcoming appointments',
    'Ação rápida para criar um novo horário': 'Quick action to create a new slot',

    'Galeria interativa 3D': 'Interactive 3D gallery',
    'Tela conceitual de galeria com esferas, anéis, cubo e cápsula em estilo 3D': 'Concept gallery screen with spheres, rings, a cube and a capsule in 3D style',
    'Estudo de experiência visual com objetos 3D, materiais metálicos e filtros por categoria.': 'Study of a visual experience with 3D objects, metallic materials and category filters.',
    'Conceito de vitrine interativa para apresentar objetos e materiais em 3D diretamente no navegador, explorando luz, reflexos e profundidade.':
      'Concept of an interactive showcase to present objects and materials in 3D right in the browser, exploring light, reflections and depth.',
    'Coleção de formas com materiais cromados': 'Collection of shapes with chrome materials',
    'Filtros por tipo de objeto': 'Filters by object type',
    'Composição com iluminação e sombras suaves': 'Composition with lighting and soft shadows',

    // Parceiros
    'Empresas que caminham com a gente.': 'Companies that walk alongside us.',
    'Parcerias com quem também vive de tecnologia e de bons projetos. Clique em um logotipo para visitar o site oficial.':
      'Partnerships with people who also live for technology and good projects. Click a logo to visit the official website.',
    'Logotipo oficial da Exact-Ti': 'Official Exact-Ti logo',
    'Logotipo oficial da OncoTime': 'Official OncoTime logo',
    'Logotipo oficial da Malha Ação': 'Official Malha Ação logo',
    '(abre o site oficial em nova aba)': '(opens the official website in a new tab)',

    // Depoimentos
    'Quem já tirou a ideia do papel com a gente.': 'People who brought their ideas to life with us.',
    'Relatos de clientes, publicados com autorização, com nome, empresa e o lugar onde foram escritos.':
      'Client testimonials, published with permission, with name, company and where they were written.',
    'via': 'via',
    'ver original': 'see original',
    'Site institucional': 'Company website',
    'Landing page': 'Landing page',
    'Plataforma digital': 'Digital platform',
    'Automação de processos': 'Process automation',

    // Contato
    'Conte o que você quer construir.': 'Tell us what you want to build.',
    'Pode ser uma ideia ainda solta ou um projeto com prazo. Mande uma mensagem e a gente responde pelo WhatsApp.':
      'It can be a loose idea or a project with a deadline. Send a message and we will reply on WhatsApp.',
    'Telefone': 'Phone',
    'Copiar o número de telefone 34 99500781': 'Copy the phone number +55 34 99500781',
    'Copiar': 'Copy',
    'Copiado': 'Copied',
    'Copie manualmente': 'Copy it manually',
    '(abre em nova aba)': '(opens in a new tab)',
    'Envie sua mensagem': 'Send your message',
    'Campos marcados com * são obrigatórios.': 'Fields marked with * are required.',
    'Nome *': 'Name *',
    'E-mail *': 'Email *',
    'Assunto *': 'Subject *',
    'Mensagem *': 'Message *',
    'Enviar pelo WhatsApp': 'Send via WhatsApp',
    'Enviar mensagem': 'Send message',
    'Ao enviar, o WhatsApp abre com sua mensagem pronta para a DevGenius. É só confirmar o envio na conversa.':
      'When you send it, WhatsApp opens with your message ready for DevGenius. Just confirm it in the chat.',
    'Sua mensagem chega direto no e-mail da DevGenius. Se preferir, a conversa também pode seguir pelo WhatsApp.':
      'Your message goes straight to DevGenius’s inbox. If you prefer, we can also talk on WhatsApp.',
    'Informe seu nome (mínimo de 2 caracteres).': 'Enter your name (at least 2 characters).',
    'Informe seu e-mail.': 'Enter your email.',
    'Informe um e-mail válido, como nome@empresa.com.': 'Enter a valid email, like name@company.com.',
    'Informe o assunto (mínimo de 3 caracteres).': 'Enter a subject (at least 3 characters).',
    'Escreva sua mensagem (mínimo de 10 caracteres).': 'Write your message (at least 10 characters).',
    'Revise os campos destacados antes de enviar.': 'Please review the highlighted fields before sending.',
    'Enviando sua mensagem…': 'Sending your message…',
    'Mensagem enviada! A DevGenius vai responder no e-mail que você informou.': 'Message sent! DevGenius will reply to the email you provided.',
    'Prefere o WhatsApp? Abrir conversa': 'Prefer WhatsApp? Open chat',
    'Não foi possível enviar agora. Você pode mandar a mesma mensagem pelo WhatsApp.': 'We could not send it right now. You can send the same message on WhatsApp.',
    'Abrir conversa no WhatsApp': 'Open WhatsApp chat',
    'Conversar no WhatsApp': 'Chat on WhatsApp',

    // Rodapé
    'Tecnologia que transforma ideias em soluções reais.': 'Technology that turns ideas into real solutions.',
    'Rodapé': 'Footer',
    'DevGenius. Todos os direitos reservados.': 'DevGenius. All rights reserved.',
    'Ver abertura': 'Watch intro',
    'Jogar': 'Play',
    'Voltar ao topo': 'Back to top'
  };

  // Textos com partes variáveis
  var PATTERNS = [
    [/^(\d+) projetos?$/, function (m, n) { return n + (n === '1' ? ' project' : ' projects'); }],
    [/^Ver detalhes: (.+) \((.+)\)$/, function (m, a, b) { return 'View details: ' + tr(a) + ' (' + tr(b) + ')'; }]
  ];

  function tr(s) {
    var key = s.replace(/\s+/g, ' ').trim();
    if (!key) return s;
    var out = EN[key];
    if (out === undefined) {
      for (var i = 0; i < PATTERNS.length; i++) {
        var m = PATTERNS[i][0].exec(key);
        if (m) { out = PATTERNS[i][1].apply(null, m); break; }
      }
    }
    if (out === undefined) return s;
    var lead = /^\s*/.exec(s)[0];
    var trail = /\s*$/.exec(s)[0];
    return lead + out + trail;
  }
  window.DG_T = tr;

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 0, TEXTAREA: 1, svg: 1, SVG: 1 };
  var ATTRS = ['aria-label', 'title', 'alt', 'placeholder'];

  // Não traduz o que já está marcado em outro idioma (ex.: depoimento original).
  function keep(el) {
    var l = el.closest && el.closest('[lang]');
    return l && l !== document.documentElement && !/^en\b/i.test(l.getAttribute('lang'));
  }

  function attrs(el) {
    if (keep(el)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v) {
        var n = tr(v);
        if (n !== v) el.setAttribute(ATTRS[i], n);
      }
    }
  }

  function walk(root) {
    if (root.nodeType === 3) {
      var p = root.parentNode;
      if (p && !SKIP[p.nodeName] && !keep(p)) {
        var n = tr(root.data);
        if (n !== root.data) root.data = n;
      }
      return;
    }
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    attrs(root);
    var tw = document.createTreeWalker(root, 5 /* elementos e textos */, {
      acceptNode: function (node) {
        return node.nodeType === 1 && SKIP[node.nodeName] ? 2 /* rejeita o ramo */ : 1;
      }
    });
    var node;
    while ((node = tw.nextNode())) {
      if (node.nodeType === 1) attrs(node);
      else if (!keep(node.parentNode)) {
        var t = tr(node.data);
        if (t !== node.data) node.data = t;
      }
    }
  }

  var html = document.documentElement;
  html.setAttribute('lang', 'en');
  document.title = tr(document.title);
  var metas = document.querySelectorAll('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]');
  for (var i = 0; i < metas.length; i++) {
    var c = metas[i].getAttribute('content');
    if (c) metas[i].setAttribute('content', tr(c));
  }
  var ogLocale = document.querySelector('meta[property="og:locale"]');
  if (ogLocale) ogLocale.setAttribute('content', 'en_US');

  walk(document.body);
  setSwitches();

  // O que o script.js montar depois (portfólio, mensagens) também é traduzido.
  if ('MutationObserver' in window) {
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r.type === 'childList') {
          for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        } else if (r.type === 'attributes' && ATTRS.indexOf(r.attributeName) > -1) {
          attrs(r.target);
        } else if (r.type === 'characterData') {
          walk(r.target);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
})();
