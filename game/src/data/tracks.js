// Race layouts.
//
// A layout is a list of junctions the route must pass through, plus where the
// start line and the pit box sit along it. The geometry itself comes from the
// city, so a track is a way through Vale Harbor rather than a separate world.

export const TRACKS = [
  {
    id: 'tk_kerrow', name: { en: 'Kerrow Loop', pt: 'Volta de Kerrow' },
    region: 'downtown', closed: true, difficulty: 1,
    junctions: ['dt_1_1', 'dt_3_1', 'dt_3_2', 'dt_1_2'],
    startAt: 0.08, pitAt: null, pitSide: 1,
    blurb: { en: 'Four blocks of the downtown grid. Tight, lit and completely unforgiving of a late brake.',
      pt: 'Quatro quarteirões do centro. Apertada, iluminada e implacável com uma freada tardia.' },
  },
  {
    id: 'tk_lantern', name: { en: 'Lantern Sprint', pt: 'Sprint da Lanterna' },
    region: 'downtown', closed: false, difficulty: 1,
    junctions: ['dt_0_0', 'dt_4_3'],
    startAt: 0.02, pitAt: null, pitSide: 1,
    blurb: { en: 'Corner to corner of the grid, as fast as the lights let you.',
      pt: 'De canto a canto da grade, tão rápido quanto os semáforos deixarem.' },
  },
  {
    id: 'tk_downtown_grand', name: { en: 'Downtown Grand', pt: 'Grande Circuito do Centro' },
    region: 'downtown', closed: true, difficulty: 2,
    junctions: ['dt_0_0', 'dt_4_0', 'dt_4_3', 'dt_0_3'],
    startAt: 0.03, pitAt: 0.52, pitSide: 1,
    blurb: { en: 'The outside of the whole grid, with two avenues to make up for the corners.',
      pt: 'Todo o perímetro da grade, com duas avenidas para compensar as curvas.' },
  },
  {
    id: 'tk_halide', name: { en: 'Halide Circuit', pt: 'Circuito Halide' },
    region: 'nightDistrict', closed: true, difficulty: 2,
    junctions: ['nd_0_0', 'nd_3_0', 'nd_3_2', 'nd_0_2'],
    startAt: 0.05, pitAt: 0.5, pitSide: -1,
    blurb: { en: 'Neon on wet asphalt, and a diagonal that rewards anyone brave enough to use it.',
      pt: 'Neon no asfalto molhado, e uma diagonal que premia quem tiver coragem de usá-la.' },
  },
  {
    id: 'tk_neon_sprint', name: { en: 'Neon Sprint', pt: 'Sprint do Neon' },
    region: 'nightDistrict', closed: false, difficulty: 2,
    junctions: ['nd_0_0', 'nd_3_2'],
    startAt: 0.02, pitAt: null, pitSide: 1,
    blurb: { en: 'Straight across Halide Row on the diagonal. Over before you have settled.',
      pt: 'Direto pela Halide Row na diagonal. Acaba antes de você se ajeitar.' },
  },
  {
    id: 'tk_quay', name: { en: 'Fisher Quay', pt: 'Cais Fisher' },
    region: 'industrial', closed: true, difficulty: 2,
    junctions: ['in_0_0', 'in_3_0', 'in_3_2', 'in_0_2'],
    startAt: 0.04, pitAt: 0.5, pitSide: 1,
    blurb: { en: 'Broken asphalt and container walls. Wide enough to be brave, rough enough to punish it.',
      pt: 'Asfalto quebrado e paredes de contêiner. Larga o bastante para ousar, ruim o bastante para punir.' },
  },
  {
    id: 'tk_foundry', name: { en: 'Foundry Dash', pt: 'Corrida da Fundição' },
    region: 'industrial', closed: false, difficulty: 2,
    junctions: ['in_0_2', 'in_3_0'],
    startAt: 0.02, pitAt: null, pitSide: 1,
    blurb: { en: 'Diagonally across the quay, through everything in the way.',
      pt: 'Na diagonal pelo cais, através de tudo que estiver no caminho.' },
  },
  {
    id: 'tk_mole', name: { en: 'North Mole', pt: 'Molhe Norte' },
    region: 'harbor', closed: true, difficulty: 3,
    junctions: ['hb_0', 'hb_2', 'hb_4'],
    startAt: 0.03, pitAt: 0.48, pitSide: 1,
    blurb: { en: 'A breakwater loop with the sea on both sides. There is nowhere to run wide.',
      pt: 'Uma volta no quebra-mar com mar dos dois lados. Não há para onde abrir.' },
  },
  {
    id: 'tk_fields', name: { en: 'Marrow Fields', pt: 'Campos de Marrow' },
    region: 'rural', closed: true, difficulty: 3,
    junctions: ['ru_0', 'ru_2', 'ru_4', 'ru_6'],
    startAt: 0.02, pitAt: 0.5, pitSide: 1,
    blurb: { en: 'Hedges, blind crests and no kerbs to lean on.',
      pt: 'Cercas vivas, lombadas cegas e nenhuma zebra para se apoiar.' },
  },
  {
    id: 'tk_yard', parScale: 1.15, name: { en: 'The Old Yard', pt: 'O Pátio Velho' },
    region: 'rural', closed: false, difficulty: 3,
    junctions: ['ru_2', 'ru_farm', 'ru_3'],
    startAt: 0.02, pitAt: null, pitSide: 1,
    blurb: { en: 'The gravel spur through the fields. Everything you know about grip is wrong here.',
      pt: 'O ramal de cascalho pelos campos. Tudo que você sabe sobre aderência está errado aqui.' },
  },
  {
    id: 'tk_corran_climb', parScale: 2.1, name: { en: 'Corran Climb', pt: 'Subida de Corran' },
    region: 'mountain', closed: false, difficulty: 4,
    junctions: ['mt_0', 'mt_10'],
    startAt: 0.01, pitAt: null, pitSide: 1,
    blurb: { en: 'Six switchbacks and two hundred metres of climb, with rock on one side and nothing on the other.',
      pt: 'Seis curvas fechadas e duzentos metros de subida, rocha de um lado e nada do outro.' },
  },
  {
    id: 'tk_corran_descent', parScale: 2.1, name: { en: 'Corran Descent', pt: 'Descida de Corran' },
    region: 'mountain', closed: false, difficulty: 4, reverse: true,
    junctions: ['mt_10', 'mt_0'],
    startAt: 0.01, pitAt: null, pitSide: 1,
    blurb: { en: 'The same pass downhill, where the brakes decide everything.',
      pt: 'O mesmo passo na descida, onde os freios decidem tudo.' },
  },
  {
    id: 'tk_ring', name: { en: 'The Ring', pt: 'O Anel' },
    region: 'highway', closed: false, difficulty: 3,
    junctions: ['hw_0', 'hw_4'],
    startAt: 0.01, pitAt: 0.5, pitSide: 1,
    blurb: { en: 'Half the ring road, flat out. The only place in the city a top-end car means anything.',
      pt: 'Metade do anel viário, no talo. O único lugar da cidade onde velocidade final significa algo.' },
  },
  {
    id: 'tk_crosscity', parScale: 1.2, name: { en: 'Cross-City Run', pt: 'Travessia da Cidade' },
    region: 'downtown', closed: false, difficulty: 4,
    junctions: ['hb_0', 'dt_3_1', 'nd_0_0'],
    startAt: 0.01, pitAt: 0.45, pitSide: 1,
    blurb: { en: 'Harbour to neon through the middle of everything. Four surfaces and all of the traffic.',
      pt: 'Do porto ao neon pelo meio de tudo. Quatro pisos e todo o trânsito.' },
  },
  {
    id: 'tk_grand_tour', name: { en: 'Harbor Grand Tour', pt: 'Grande Volta de Vale Harbor' },
    region: 'highway', closed: true, difficulty: 5,
    junctions: ['hw_0', 'hw_2', 'hw_4', 'hw_6', 'hw_8', 'hw_9'],
    startAt: 0.01, pitAt: 0.34, pitSide: 1,
    blurb: { en: 'The whole ring road, every district in one lap. The longest thing in the city.',
      pt: 'Todo o anel viário, cada distrito numa volta. A coisa mais longa da cidade.' },
  },
];

const BY_ID = new Map(TRACKS.map((t) => [t.id, t]));
export const trackById = (id) => BY_ID.get(id);
export function requireTrack(id) {
  const t = BY_ID.get(id);
  if (t) return t;
  console.warn(`[data] unknown track "${id}"`);
  return TRACKS[0];
}
