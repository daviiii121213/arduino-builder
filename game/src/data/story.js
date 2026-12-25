// The opening.
//
// A person inherits a car from someone who loved cars, and decides to do
// something with it. Narrative text carries both languages inline rather
// than going through the interface dictionary: the two are written together
// and read as prose, not as labels.

export const CHAPTERS = [
  {
    id: 'intro',
    title: { en: 'THE INHERITANCE', pt: 'A HERANÇA' },
    scenes: [
      {
        id: 'st_memory', art: 'memory', music: 'story', ambience: 'garage', hour: 15,
        caption: { en: 'Kerrow Street · twenty years ago', pt: 'Rua Kerrow · vinte anos atrás' },
        lines: [
          { text: { en: 'He never explained anything. He just handed you the smaller spanner and waited.',
            pt: 'Ele nunca explicava nada. Só te passava a chave menor e esperava.' } },
          { text: { en: 'Two machines lived in that lock-up. One he drove. One stayed under a sheet.',
            pt: 'Duas máquinas viviam naquele galpão. Uma ele dirigia. A outra ficava sob um lençol.' } },
          { speaker: { en: 'Your uncle', pt: 'Seu tio' },
            text: { en: 'That one is not finished. When it is, it will be worth the wait.',
              pt: 'Aquele ali não está pronto. Quando estiver, vai ter valido a espera.' } },
        ],
      },
      {
        id: 'st_letter', art: 'letter', music: 'story', ambience: 'city', hour: 11,
        caption: { en: 'A Tuesday, this spring', pt: 'Uma terça-feira, nesta primavera' },
        lines: [
          { text: { en: 'The solicitor sent two things: a key with a worn leather fob, and four lines in his handwriting.',
            pt: 'O advogado mandou duas coisas: uma chave com um chaveiro de couro gasto, e quatro linhas com a letra dele.' } },
          { speaker: { en: 'The letter', pt: 'A carta' },
            text: { en: 'Unit four, Kerrow Street. It still runs. Do not sell it to anyone who asks what it is worth.',
              pt: 'Unidade quatro, Rua Kerrow. Ainda anda. Não venda para ninguém que pergunte quanto vale.' } },
        ],
      },
      {
        id: 'st_arrival', art: 'lockup', music: 'story', ambience: 'city', hour: 12,
        caption: { en: 'Unit four', pt: 'Unidade quatro' },
        lines: [
          { text: { en: 'Six identical doors in the rain. The fourth one has a different padlock, because he never trusted the one they fitted.',
            pt: 'Seis portas iguais na chuva. A quarta tem outro cadeado, porque ele nunca confiou no que veio de fábrica.' } },
        ],
      },
      {
        id: 'st_reveal', art: 'reveal', music: 'story', ambience: 'garage', hour: 12,
        lines: [
          { text: { en: 'The sheet comes off in one movement, the way he always did it, and twenty years of dust goes up into the light.',
            pt: 'O lençol sai num movimento só, do jeito que ele sempre fazia, e vinte anos de poeira sobem na luz.' } },
          { text: { en: 'An eighty-nine Sable RS. Faded, rusting at the sills, tyres gone square from standing.',
            pt: 'Um Sable RS de oitenta e nove. Desbotado, enferrujando nas soleiras, pneus quadrados de tanto parar.' } },
          { text: { en: 'It turns over on the third try.',
            pt: 'Pega na terceira tentativa.' }, hold: 4 },
        ],
      },
      {
        id: 'st_decision', art: 'rooftop', music: 'story', ambience: 'night', hour: 23,
        caption: { en: 'Vale Harbor · that night', pt: 'Vale Harbor · naquela noite' },
        lines: [
          { text: { en: 'From up here the whole city is a circuit: the grid, the neon, the quay, the ring road out past the fields.',
            pt: 'Daqui de cima a cidade inteira é um circuito: a grade, o neon, o cais, o anel viário passando os campos.' } },
          { text: { en: 'People still race all of it. Somebody at the Kerrow meet asked whose car that was.',
            pt: 'Ainda correm em tudo isso. Alguém no encontro de Kerrow perguntou de quem era aquele carro.' } },
          { text: { en: 'You told them. They knew the name.',
            pt: 'Você disse. Eles conheciam o nome.' } },
        ],
      },
      {
        id: 'st_first_night', art: 'firstnight', music: 'story', ambience: 'garage', hour: 1,
        lines: [
          { text: { en: 'There is no money, one tired car and a lock-up that leans. It is somewhere to start.',
            pt: 'Não há dinheiro, só um carro cansado e um galpão torto. É um começo.' } },
          { text: { en: 'The brakes need doing before anything else. He would have said the same.',
            pt: 'Os freios vêm antes de tudo. Ele teria dito o mesmo.' }, hold: 4 },
        ],
      },
    ],
  },
];

export const STORY_SCENES = CHAPTERS.flatMap((c) => c.scenes);
export const storyScene = (id) => STORY_SCENES.find((s) => s.id === id);
