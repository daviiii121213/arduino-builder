/* DevGenius Site Creator — biblioteca de segmentos, modelos visuais e frases.
   Os 28 textos de "prompt" são exatamente os modelos visuais definidos no briefing.
   Paleta de cada modelo: [fundo Hero, texto Hero, destaque, fundo Sobre, texto Sobre, fundo Rodapé, texto Rodapé] */
window.SC_DATA = {
  segments: [
    {
      id: 'tecnologia', name: 'Tecnologia', blurb: 'Software, SaaS, TI e startups.',
      models: [
        { name: 'Futurista 3D', prompt: 'Crie um site tecnológico futurista, com visual 3D, fundo escuro e detalhes azuis.', palette: ['#060B1A', '#FFFFFF', '#2F7BFF', '#0B1326', '#E6ECF8', '#03060F', '#AFC0DD'] },
        { name: 'Minimalista', prompt: 'Crie um site tecnológico minimalista, com fundo branco, elementos limpos e tipografia moderna.', palette: ['#FFFFFF', '#0E1320', '#1E5EFF', '#F5F7FA', '#1B2233', '#0E1320', '#C9D1E0'] },
        { name: 'Corporativo', prompt: 'Crie um site tecnológico corporativo, com azul-marinho, branco e aparência profissional.', palette: ['#0B1F44', '#FFFFFF', '#3D8BFF', '#FFFFFF', '#0B1F44', '#081733', '#C7D3EA'] },
        { name: 'Criativo', prompt: 'Crie um site tecnológico criativo, com gradientes, animações e elementos geométricos.', palette: ['#140B2E', '#FFFFFF', '#8B5CF6', '#1C1240', '#EDE7FF', '#0D0720', '#BFB3E6'] }
      ],
      focus: 'apresentar a solução tecnológica com clareza, transmitir inovação e confiança técnica, e conduzir o visitante a falar com a equipe',
      imagery: 'ilustrações e composições tecnológicas (interfaces, elementos 3D, redes, telas)',
      phrases: {
        titles: ['Tecnologia que impulsiona o seu negócio', 'Soluções digitais sob medida', 'Inovação que gera resultado'],
        subtitles: ['Desenvolvemos sistemas, sites e automações para empresas que querem crescer.', 'Do planejamento à entrega, cuidamos de cada etapa do seu projeto digital.'],
        aboutTitles: ['Quem somos', 'Tecnologia com propósito'],
        aboutTexts: ['Somos uma equipe focada em transformar ideias em produtos digitais funcionais, seguros e fáceis de usar.', 'Unimos estratégia, design e desenvolvimento para entregar soluções que resolvem problemas reais.']
      }
    },
    {
      id: 'academia', name: 'Academia', blurb: 'Academias, studios e treinamento.',
      models: [
        { name: 'Intenso', prompt: 'Crie um site fitness intenso, com fundo preto, detalhes vermelhos e imagens esportivas.', palette: ['#0A0A0A', '#FFFFFF', '#E4162B', '#141414', '#F2F2F2', '#050505', '#A8A8A8'] },
        { name: 'Moderno', prompt: 'Crie um site de academia moderno, com fundo escuro e detalhes verdes.', palette: ['#0C110E', '#FFFFFF', '#22C55E', '#121A15', '#E8F3EC', '#070A08', '#A3B5A9'] },
        { name: 'Premium', prompt: 'Crie um site fitness premium, com tons neutros e fotografias profissionais.', palette: ['#EFEBE5', '#1D1B18', '#8A7356', '#FFFFFF', '#2A2622', '#1D1B18', '#CFC6B8'] },
        { name: 'Energético', prompt: 'Crie um site esportivo energético, com cores vibrantes e elementos dinâmicos.', palette: ['#FF4D00', '#FFFFFF', '#FFE600', '#1A1A2E', '#FFFFFF', '#10101E', '#C9C9D9'] }
      ],
      focus: 'motivar o visitante, mostrar a estrutura e a proposta de treino e incentivar o contato para começar',
      imagery: 'imagens esportivas e de equipamentos de treino',
      phrases: {
        titles: ['Seu melhor treino começa aqui', 'Mais força, mais saúde, mais você', 'Treine com quem entende'],
        subtitles: ['Estrutura completa e acompanhamento para você alcançar seus objetivos.', 'Venha conhecer nossa academia e dar o primeiro passo hoje.'],
        aboutTitles: ['Sobre a academia', 'Nossa proposta'],
        aboutTexts: ['Um espaço pensado para quem quer evoluir com segurança, disciplina e acompanhamento de perto.', 'Acreditamos que cada aluno tem um ritmo e um objetivo, e organizamos o treino a partir disso.']
      }
    },
    {
      id: 'clinica', name: 'Clínica', blurb: 'Clínicas, consultórios e saúde.',
      models: [
        { name: 'Clean', prompt: 'Crie um site médico clean, com branco, azul-claro e aparência acolhedora.', palette: ['#F3F8FE', '#16324F', '#3D8FE0', '#FFFFFF', '#1F3A57', '#16324F', '#CFE0F2'] },
        { name: 'Premium', prompt: 'Crie um site de clínica premium, com tons bege e detalhes dourados.', palette: ['#F4EDE3', '#2B2419', '#B8913F', '#FFFFFF', '#3A3124', '#2B2419', '#DDD1BE'] },
        { name: 'Moderno', prompt: 'Crie um site médico moderno, com azul-marinho e branco.', palette: ['#0F2A4A', '#FFFFFF', '#4FA3F7', '#FFFFFF', '#0F2A4A', '#0A1E36', '#C5D4E8'] },
        { name: 'Minimalista', prompt: 'Crie um site de saúde minimalista, com tons suaves e elementos delicados.', palette: ['#F7F6F3', '#3B4A47', '#8FB8AE', '#FFFFFF', '#3B4A47', '#E9EEEC', '#3B4A47'] }
      ],
      focus: 'transmitir cuidado, confiança e profissionalismo, explicar o atendimento e facilitar o agendamento',
      imagery: 'imagens de saúde, ambientes acolhedores e elementos médicos',
      phrases: {
        titles: ['Cuidado de verdade com a sua saúde', 'Atendimento humano e atencioso', 'Sua saúde em boas mãos'],
        subtitles: ['Agende sua consulta e seja atendido com atenção e respeito.', 'Um ambiente acolhedor para cuidar de você e da sua família.'],
        aboutTitles: ['Sobre a clínica', 'Nosso cuidado'],
        aboutTexts: ['Nossa prioridade é oferecer um atendimento próximo, claro e respeitoso em cada etapa.', 'Trabalhamos para que cada paciente se sinta ouvido, orientado e bem cuidado.']
      }
    },
    {
      id: 'restaurante', name: 'Restaurante', blurb: 'Restaurantes, bares e delivery.',
      models: [
        { name: 'Sofisticado', prompt: 'Crie um site gastronômico sofisticado, com preto, dourado e fotografias de pratos.', palette: ['#0D0B09', '#F5EFE6', '#C9A24A', '#15120F', '#EDE5D8', '#080706', '#B8AD9C'] },
        { name: 'Moderno', prompt: 'Crie um site de restaurante moderno, com tons terrosos e imagens grandes.', palette: ['#3B2A20', '#FFF7EE', '#D9773B', '#F6EEE4', '#3B2A20', '#2A1E17', '#D8C7B5'] },
        { name: 'Hamburgueria', prompt: 'Crie um site de hamburgueria, com vermelho, amarelo e visual marcante.', palette: ['#D7261E', '#FFFFFF', '#FFC72C', '#FFF4D6', '#2A1A12', '#1A0F0B', '#F5D9A8'] },
        { name: 'Premium', prompt: 'Crie um site gastronômico premium, com fundo escuro e tipografia elegante.', palette: ['#111214', '#F2EEE8', '#B08D57', '#1A1B1E', '#E8E3DB', '#0A0B0C', '#A9A39A'] }
      ],
      focus: 'despertar o apetite, apresentar a proposta da casa e facilitar reservas ou pedidos',
      imagery: 'imagens de pratos, ambiente e mesa',
      phrases: {
        titles: ['Sabores que ficam na memória', 'Uma experiência à mesa', 'Feito com cuidado, servido com carinho'],
        subtitles: ['Venha nos visitar ou faça seu pedido agora mesmo.', 'Ingredientes selecionados e preparo cuidadoso em cada prato.'],
        aboutTitles: ['Nossa história', 'Sobre a casa'],
        aboutTexts: ['Cozinhamos com atenção aos detalhes para que cada visita seja especial.', 'Um ambiente acolhedor, pratos bem servidos e atendimento atencioso.']
      }
    },
    {
      id: 'imobiliaria', name: 'Imobiliária', blurb: 'Imobiliárias, corretores e construtoras.',
      models: [
        { name: 'Luxuoso', prompt: 'Crie um site imobiliário luxuoso, com preto, dourado e fotografias arquitetônicas.', palette: ['#0B0C0F', '#F4EFE6', '#C9A45C', '#14161A', '#E9E3D8', '#060709', '#A9A296'] },
        { name: 'Moderno', prompt: 'Crie um site imobiliário moderno, com branco, azul-marinho e layout clean.', palette: ['#FFFFFF', '#0F2240', '#1F4E8C', '#F3F6FA', '#0F2240', '#0F2240', '#C6D2E3'] },
        { name: 'Premium', prompt: 'Crie um site de imóveis premium, com tons neutros e imagens amplas.', palette: ['#EEEAE3', '#24211D', '#7D6B55', '#FFFFFF', '#2E2A25', '#24211D', '#D3CBBF'] },
        { name: 'Corporativo', prompt: 'Crie um site imobiliário corporativo, com azul, branco e elementos sofisticados.', palette: ['#1D4F91', '#FFFFFF', '#F2B544', '#FFFFFF', '#14325C', '#123056', '#C9D7EC'] }
      ],
      focus: 'valorizar os imóveis, transmitir credibilidade e levar o visitante a pedir atendimento',
      imagery: 'imagens arquitetônicas, fachadas e paisagens urbanas',
      phrases: {
        titles: ['Encontre o imóvel ideal para você', 'O lugar certo para o seu próximo capítulo', 'Imóveis com atendimento de confiança'],
        subtitles: ['Atendimento personalizado para comprar, vender ou alugar com segurança.', 'Fale com nossa equipe e encontre a opção que combina com você.'],
        aboutTitles: ['Sobre nós', 'Como trabalhamos'],
        aboutTexts: ['Acompanhamos cada cliente de perto, do primeiro contato até a entrega das chaves.', 'Transparência e atenção aos detalhes guiam cada negociação.']
      }
    },
    {
      id: 'barbearia', name: 'Barbearia', blurb: 'Barbearias e estética masculina.',
      models: [
        { name: 'Clássico', prompt: 'Crie um site de barbearia clássico, com preto, dourado e estilo vintage.', palette: ['#0E0B08', '#F3E9D6', '#C99A45', '#17130E', '#EDE2CC', '#080604', '#B5A68A'] },
        { name: 'Urbano', prompt: 'Crie um site de barbearia urbano, com preto, cinza e tipografia marcante.', palette: ['#111111', '#FFFFFF', '#9CA3AF', '#1C1C1C', '#E5E5E5', '#0A0A0A', '#9CA3AF'] },
        { name: 'Premium', prompt: 'Crie um site de barbearia premium, com tons escuros e detalhes elegantes.', palette: ['#14110F', '#EFE8DF', '#A8865A', '#1D1916', '#E6DED3', '#0C0A09', '#A39889'] },
        { name: 'Moderno', prompt: 'Crie um site moderno de barbearia, com cores fortes e fotografias profissionais.', palette: ['#0F1B2D', '#FFFFFF', '#E63946', '#F1FAEE', '#0F1B2D', '#0A1320', '#C2CCDA'] }
      ],
      focus: 'mostrar estilo e qualidade do atendimento e facilitar o agendamento de horário',
      imagery: 'imagens do ambiente da barbearia e de ferramentas de corte',
      phrases: {
        titles: ['Estilo e cuidado em cada detalhe', 'Seu visual em boas mãos', 'Corte, barba e atitude'],
        subtitles: ['Agende seu horário e venha viver a experiência.', 'Atendimento caprichado em um ambiente feito para você.'],
        aboutTitles: ['Sobre a barbearia', 'Nosso estilo'],
        aboutTexts: ['Unimos técnica, atenção e um ambiente confortável para cuidar do seu visual.', 'Cada atendimento é feito com calma, precisão e atenção ao que você pede.']
      }
    },
    {
      id: 'personalizado', name: 'Personalizado', blurb: 'Qualquer outro tipo de negócio.',
      models: [
        { name: 'Exclusivo', prompt: 'Crie um site exclusivo utilizando as cores, imagens e identidade visual selecionadas.', palette: ['#141126', '#FFFFFF', '#7C5CFF', '#1C1836', '#ECE9FF', '#0C0A18', '#B9B3DA'] },
        { name: 'Minimalista', prompt: 'Crie um site minimalista respeitando integralmente as preferências do usuário.', palette: ['#FFFFFF', '#111111', '#111111', '#F6F6F6', '#222222', '#111111', '#CCCCCC'] },
        { name: 'Premium', prompt: 'Crie um site premium baseado no segmento e nas referências visuais informadas.', palette: ['#101215', '#F2F0EC', '#C2A878', '#181B20', '#E6E3DD', '#08090B', '#A7A39C'] },
        { name: 'Criativo', prompt: 'Crie um site criativo utilizando todos os elementos personalizados selecionados.', palette: ['#F7F5F0', '#1F2A44', '#E4572E', '#1F2A44', '#F7F5F0', '#E4572E', '#FFFFFF'] }
      ],
      focus: 'apresentar o negócio com clareza e conduzir o visitante ao contato, respeitando integralmente as escolhas do usuário',
      imagery: 'as imagens selecionadas pelo usuário',
      phrases: {
        titles: ['Bem-vindo ao nosso espaço', 'Feito para você', 'Conheça o nosso trabalho'],
        subtitles: ['Entre em contato e descubra como podemos ajudar.', 'Atendimento próximo e dedicado do começo ao fim.'],
        aboutTitles: ['Sobre nós', 'Nossa história'],
        aboutTexts: ['Conte aqui quem você é, o que faz e por que os clientes podem confiar no seu trabalho.', 'Use este espaço para apresentar sua proposta e o que torna seu atendimento especial.']
      }
    }
  ],
  socials: [
    { id: 'instagram', name: 'Instagram' },
    { id: 'facebook', name: 'Facebook' },
    { id: 'linkedin', name: 'LinkedIn' },
    { id: 'tiktok', name: 'TikTok' },
    { id: 'youtube', name: 'YouTube' }
  ],
  appearances: [
    { id: 'solid', name: 'Sólido' },
    { id: 'outline', name: 'Contorno' },
    { id: 'soft', name: 'Suave' },
    { id: 'gradient', name: 'Gradiente' },
    { id: 'text', name: 'Somente texto' }
  ],
  sections: [
    { id: 'hero', name: 'Hero (início)' },
    { id: 'sobre', name: 'Sobre' },
    { id: 'rodape', name: 'Rodapé (contato)' }
  ]
};
