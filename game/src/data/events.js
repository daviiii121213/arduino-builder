// Events.
//
// An event is a format on a layout with a field, a prize and a medal target.
// Medal targets are expressed as positions or as multiples of a par time
// rather than hard seconds, so adding a layout does not mean hand-tuning
// four numbers for every event on it.

export const EVENT_KIND_KEY = {
  circuit: 'race.circuit', sprint: 'race.sprint', timeTrial: 'race.timeTrial',
  duel: 'race.duel', grid: 'race.grid', speedRun: 'race.speedRun',
  endurance: 'race.endurance', special: 'race.special',
};

const POS = (b, s, g, p) => ({ kind: 'position', targets: [b, s, g, p] });
const TIME = (f) => ({ kind: 'time', factors: f });
const SPEED = (t) => ({ kind: 'speed', targets: t });

export const EVENTS = [
  // -------------------------------------------------------------- CATEGORY 0
  {
    id: 'ev_kerrow_intro', name: { en: 'Kerrow Street Meet', pt: 'Encontro da Rua Kerrow' },
    subtitle: { en: 'Your first race', pt: 'Sua primeira corrida' },
    kind: 'circuit', trackId: 'tk_kerrow', laps: 3, hub: 'lm_hub_downtown',
    category: 0, entryFee: 0, fieldSize: 6, traffic: 0.4, allowPits: false,
    weather: { kind: 'dry' }, hour: 16,
    requirements: {}, unlock: [],
    medals: POS(6, 4, 2, 1),
    rewards: { win: 2600, podium: 1500, finish: 700, medal: [200, 400, 800, 1600] },
    storyBeat: true,
    blurb: { en: 'Everyone who races in this city has started here. Three laps, no entry fee, and the whole street watching.',
      pt: 'Todo mundo que corre nesta cidade começou aqui. Três voltas, sem inscrição, e a rua inteira assistindo.' },
  },
  {
    id: 'ev_lantern_sprint', name: { en: 'Lantern Street Sprint', pt: 'Sprint da Rua Lanterna' },
    subtitle: { en: 'Corner to corner', pt: 'De canto a canto' },
    kind: 'sprint', trackId: 'tk_lantern', laps: 1, hub: 'lm_hub_downtown',
    category: 0, entryFee: 300, fieldSize: 4, traffic: 0.6, allowPits: false,
    weather: { kind: 'random' }, hour: 20,
    requirements: {}, unlock: [{ kind: 'event', eventId: 'ev_kerrow_intro' }],
    medals: POS(4, 3, 2, 1),
    rewards: { win: 3200, podium: 1700, finish: 800, medal: [250, 500, 1000, 2000] },
    blurb: { en: 'One run across the grid. The traffic does not know there is a race on.',
      pt: 'Uma passada pela grade. O trânsito não sabe que tem corrida.' },
  },
  {
    id: 'ev_kerrow_trial', name: { en: 'Kerrow Time Trial', pt: 'Tomada de Tempo de Kerrow' },
    subtitle: { en: 'Just you and the clock', pt: 'Só você e o relógio' },
    kind: 'timeTrial', trackId: 'tk_kerrow', laps: 2, hub: 'lm_hub_downtown',
    category: 0, entryFee: 200, fieldSize: 1, traffic: 0.2, allowPits: false,
    weather: { kind: 'dry' }, hour: 9,
    requirements: {}, unlock: [{ kind: 'event', eventId: 'ev_kerrow_intro' }],
    medals: TIME([1.26, 1.15, 1.06, 0.99]),
    rewards: { win: 2400, podium: 0, finish: 600, medal: [300, 600, 1200, 2400] },
    blurb: { en: 'An empty circuit at nine in the morning. Nothing to blame but yourself.',
      pt: 'Um circuito vazio às nove da manhã. Ninguém para culpar além de você.' },
  },

  // -------------------------------------------------------------- CATEGORY 1
  {
    id: 'ev_downtown_grand', name: { en: 'Downtown Grand', pt: 'Grande Prêmio do Centro' },
    subtitle: { en: 'The whole grid', pt: 'A grade inteira' },
    kind: 'circuit', trackId: 'tk_downtown_grand', laps: 4, hub: 'lm_hub_downtown',
    category: 1, entryFee: 900, fieldSize: 8, traffic: 0.7, allowPits: true,
    weather: { kind: 'random' }, hour: 15,
    requirements: { minIndex: 280 }, unlock: [{ kind: 'category', value: 1 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 7200, podium: 4000, finish: 1600, medal: [500, 1000, 2000, 4000] },
    blurb: { en: 'Four laps of the outside of the grid, eight cars, and two avenues where it is decided.',
      pt: 'Quatro voltas pelo perímetro, oito carros, e duas avenidas onde tudo se decide.' },
  },
  {
    id: 'ev_halide_night', name: { en: 'Halide Night', pt: 'Noite na Halide' },
    subtitle: { en: 'Neon and wet asphalt', pt: 'Neon e asfalto molhado' },
    kind: 'circuit', trackId: 'tk_halide', laps: 5, hub: 'lm_hub_night',
    category: 1, entryFee: 1100, fieldSize: 8, traffic: 0.5, allowPits: true,
    weather: { kind: 'random' }, hour: 23,
    requirements: { minIndex: 300 }, unlock: [{ kind: 'category', value: 1 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 8400, podium: 4600, finish: 1900, medal: [600, 1200, 2400, 4800] },
    blurb: { en: 'Halide Row after midnight, when the district belongs to whoever turns up.',
      pt: 'Halide Row depois da meia-noite, quando o distrito é de quem aparecer.' },
  },
  {
    id: 'ev_neon_duel', name: { en: 'Duel: Nadia Vasco', pt: 'Duelo: Nadia Vasco' },
    subtitle: { en: 'She runs this street', pt: 'Esta rua é dela' },
    kind: 'duel', trackId: 'tk_neon_sprint', laps: 1, hub: 'lm_hub_night',
    category: 1, entryFee: 1400, fieldSize: 2, traffic: 0.4, allowPits: false,
    weather: { kind: 'random' }, hour: 1,
    rival: 'Nadia Vasco',
    requirements: { minIndex: 320 }, unlock: [{ kind: 'event', eventId: 'ev_halide_night' }],
    medals: POS(2, 2, 1, 1),
    rewards: { win: 9000, podium: 0, finish: 1200, medal: [700, 1400, 2800, 5600] },
    blurb: { en: 'Nadia has not lost a sprint on the diagonal in two years. She will tell you so at the line.',
      pt: 'Nadia não perde um sprint na diagonal há dois anos. Ela vai te dizer isso na largada.' },
  },
  {
    id: 'ev_quay_open', name: { en: 'Fisher Quay Open', pt: 'Aberto do Cais Fisher' },
    subtitle: { en: 'Wide and broken', pt: 'Largo e quebrado' },
    kind: 'grid', trackId: 'tk_quay', laps: 4, hub: 'lm_hub_quay',
    category: 1, entryFee: 1000, fieldSize: 8, traffic: 0.5, allowPits: true,
    weather: { kind: 'random' }, hour: 12,
    requirements: { minIndex: 300 }, unlock: [{ kind: 'category', value: 1 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 7800, podium: 4300, finish: 1800, medal: [550, 1100, 2200, 4400] },
    blurb: { en: 'The dock surface is forty years old and it shows. Everything unsettles here.',
      pt: 'O piso do cais tem quarenta anos e dá para ver. Tudo desestabiliza aqui.' },
  },

  // -------------------------------------------------------------- CATEGORY 2
  {
    id: 'ev_mole_circuit', name: { en: 'North Mole Circuit', pt: 'Circuito do Molhe Norte' },
    subtitle: { en: 'Sea on both sides', pt: 'Mar dos dois lados' },
    kind: 'circuit', trackId: 'tk_mole', laps: 6, hub: 'lm_hub_mole',
    category: 2, entryFee: 2200, fieldSize: 8, traffic: 0.3, allowPits: true,
    weather: { kind: 'random' }, hour: 17,
    requirements: { minIndex: 420 }, unlock: [{ kind: 'category', value: 2 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 15000, podium: 8200, finish: 3400, medal: [900, 1800, 3600, 7200] },
    blurb: { en: 'Six laps of the breakwater. The wall is concrete and the other side is the harbour.',
      pt: 'Seis voltas no quebra-mar. A parede é de concreto e do outro lado é o porto.' },
  },
  {
    id: 'ev_fields_loop', name: { en: 'Marrow Fields Loop', pt: 'Volta dos Campos de Marrow' },
    subtitle: { en: 'Blind crests', pt: 'Lombadas cegas' },
    kind: 'circuit', trackId: 'tk_fields', laps: 3, hub: 'lm_hub_fields',
    category: 2, entryFee: 1900, fieldSize: 6, traffic: 0.2, allowPits: false,
    weather: { kind: 'random' }, hour: 7,
    requirements: { minIndex: 400 }, unlock: [{ kind: 'category', value: 2 }],
    medals: POS(6, 4, 2, 1),
    rewards: { win: 13000, podium: 7000, finish: 3000, medal: [800, 1600, 3200, 6400] },
    blurb: { en: 'Country lanes at dawn. No kerbs, no run-off and a hedge on both sides.',
      pt: 'Estradinhas rurais ao amanhecer. Sem zebras, sem escape e cerca viva dos dois lados.' },
  },
  {
    id: 'ev_yard_run', name: { en: 'The Old Yard', pt: 'O Pátio Velho' },
    subtitle: { en: 'Gravel, not asphalt', pt: 'Cascalho, não asfalto' },
    kind: 'sprint', trackId: 'tk_yard', laps: 1, hub: 'lm_hub_fields',
    category: 2, entryFee: 1600, fieldSize: 6, traffic: 0.1, allowPits: false,
    weather: { kind: 'random' }, hour: 18,
    requirements: { minIndex: 360 }, unlock: [{ kind: 'category', value: 2 }],
    medals: POS(6, 4, 2, 1),
    rewards: { win: 11000, podium: 6000, finish: 2600, medal: [700, 1400, 2800, 5600] },
    blurb: { en: 'Loose surface all the way. Gravel tyres or a very good imagination.',
      pt: 'Piso solto do começo ao fim. Pneus de cascalho ou uma imaginação muito boa.' },
  },
  {
    id: 'ev_ring_blast', name: { en: 'Ring Blast', pt: 'Tiro no Anel' },
    subtitle: { en: 'Flat out', pt: 'No talo' },
    kind: 'speedRun', trackId: 'tk_ring', laps: 1, hub: 'lm_hub_ring',
    category: 2, entryFee: 1800, fieldSize: 6, traffic: 0.6, allowPits: false,
    weather: { kind: 'dry' }, hour: 14,
    requirements: { minIndex: 420 }, unlock: [{ kind: 'category', value: 2 }],
    medals: SPEED([170, 200, 225, 245]),
    rewards: { win: 12000, podium: 6500, finish: 2800, medal: [800, 1600, 3200, 6400] },
    blurb: { en: 'Half the ring road. The medal is a speed, not a position — get it wound up.',
      pt: 'Metade do anel. A medalha é velocidade, não posição — enrole tudo.' },
  },

  // -------------------------------------------------------------- CATEGORY 3
  {
    id: 'ev_corran_trial', name: { en: 'Corran Climb', pt: 'Subida de Corran' },
    subtitle: { en: 'Against the clock', pt: 'Contra o relógio' },
    kind: 'timeTrial', trackId: 'tk_corran_climb', laps: 1, hub: 'lm_hub_pass',
    category: 3, entryFee: 2600, fieldSize: 1, traffic: 0.1, allowPits: false,
    weather: { kind: 'random' }, hour: 8,
    requirements: { minIndex: 520 }, unlock: [{ kind: 'category', value: 3 }],
    medals: TIME([1.24, 1.14, 1.05, 0.98]),
    rewards: { win: 20000, podium: 0, finish: 5000, medal: [1200, 2400, 4800, 9600] },
    blurb: { en: 'Six switchbacks, a two hundred metre climb and a drop you do not want to look at.',
      pt: 'Seis curvas fechadas, duzentos metros de subida e um abismo que é melhor não olhar.' },
  },
  {
    id: 'ev_corran_descent', name: { en: 'Corran Descent', pt: 'Descida de Corran' },
    subtitle: { en: 'Everything on the brakes', pt: 'Tudo nos freios' },
    kind: 'sprint', trackId: 'tk_corran_descent', laps: 1, hub: 'lm_hub_pass',
    category: 3, entryFee: 3000, fieldSize: 6, traffic: 0.1, allowPits: false,
    weather: { kind: 'random' }, hour: 19,
    requirements: { minIndex: 540 }, unlock: [{ kind: 'event', eventId: 'ev_corran_trial' }],
    medals: POS(6, 4, 2, 1),
    rewards: { win: 24000, podium: 13000, finish: 5400, medal: [1400, 2800, 5600, 11200] },
    briefing: { en: 'Your brakes will not survive this on a worn set. Check them before you start.',
      pt: 'Seus freios não sobrevivem a isto gastos. Confira antes de largar.' },
    blurb: { en: 'The same pass downhill at dusk. Brake life decides this, not power.',
      pt: 'O mesmo passo na descida, ao anoitecer. Quem decide são os freios, não a potência.' },
  },
  {
    id: 'ev_crosscity', name: { en: 'Cross-City Run', pt: 'Travessia da Cidade' },
    subtitle: { en: 'Harbour to neon', pt: 'Do porto ao neon' },
    kind: 'sprint', trackId: 'tk_crosscity', laps: 1, hub: 'lm_hub_quay',
    category: 3, entryFee: 2800, fieldSize: 8, traffic: 1, allowPits: false,
    weather: { kind: 'random' }, hour: 18,
    requirements: { minIndex: 500 }, unlock: [{ kind: 'category', value: 3 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 22000, podium: 12000, finish: 5000, medal: [1300, 2600, 5200, 10400] },
    blurb: { en: 'Right through the middle of everything at rush hour. Four surfaces and all of the traffic.',
      pt: 'Direto pelo meio de tudo no horário de pico. Quatro pisos e todo o trânsito.' },
  },
  {
    id: 'ev_mole_endurance', name: { en: 'North Mole Endurance', pt: 'Endurance do Molhe Norte' },
    subtitle: { en: 'Twelve laps, one stop', pt: 'Doze voltas, uma parada' },
    kind: 'endurance', trackId: 'tk_mole', laps: 12, hub: 'lm_hub_mole',
    category: 3, entryFee: 3400, fieldSize: 8, traffic: 0.3, allowPits: true,
    weather: { kind: 'random' }, hour: 15,
    requirements: { minIndex: 540 }, unlock: [{ kind: 'category', value: 3 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 30000, podium: 16000, finish: 7000, medal: [1600, 3200, 6400, 12800] },
    briefing: { en: 'Nobody finishes this on one set of tyres. Plan the stop.',
      pt: 'Ninguém termina isto com um jogo de pneus. Planeje a parada.' },
    blurb: { en: 'Twelve laps of the breakwater. Fuel, tyres and brakes all matter more than pace.',
      pt: 'Doze voltas no quebra-mar. Combustível, pneus e freios importam mais que ritmo.' },
  },

  // -------------------------------------------------------------- CATEGORY 4
  {
    id: 'ev_storm_special', name: { en: 'Storm Warning', pt: 'Alerta de Tempestade' },
    subtitle: { en: 'They ran it anyway', pt: 'Correram mesmo assim' },
    kind: 'special', trackId: 'tk_downtown_grand', laps: 5, hub: 'lm_hub_downtown',
    category: 4, entryFee: 4200, fieldSize: 8, traffic: 0.6, allowPits: true,
    weather: { kind: 'fixed', weather: 'storm' }, hour: 22,
    requirements: { minIndex: 600 }, unlock: [{ kind: 'category', value: 4 }],
    medals: POS(8, 5, 3, 1),
    rewards: { win: 40000, podium: 22000, finish: 9000, medal: [2000, 4000, 8000, 16000] },
    briefing: { en: 'Full wet tyres are strongly advised. Braking distances roughly double.',
      pt: 'Pneus de chuva são fortemente recomendados. As distâncias de frenagem praticamente dobram.' },
    blurb: { en: 'Five laps of downtown in a full storm. Standing water at every junction. Nobody sensible entered.',
      pt: 'Cinco voltas no centro em plena tempestade. Poça em cada cruzamento. Ninguém sensato se inscreveu.' },
  },
  {
    id: 'ev_elite_night', name: { en: 'Elite Night Series', pt: 'Série Noturna de Elite' },
    subtitle: { en: 'Invitation only', pt: 'Só por convite' },
    kind: 'grid', trackId: 'tk_halide', laps: 8, hub: 'lm_hub_night',
    category: 4, entryFee: 5000, fieldSize: 8, traffic: 0.4, allowPits: true,
    weather: { kind: 'random' }, hour: 2,
    requirements: { minIndex: 620, classes: ['super', 'elite'] },
    unlock: [{ kind: 'category', value: 4 }],
    medals: POS(8, 4, 2, 1),
    rewards: { win: 44000, podium: 24000, finish: 10000, medal: [2200, 4400, 8800, 17600] },
    blurb: { en: 'Eight laps of the Halide, elite machinery only, at an hour when the district belongs to the racers.',
      pt: 'Oito voltas na Halide, só máquinas de elite, numa hora em que o distrito é dos pilotos.' },
  },
  {
    id: 'ev_grand_tour', name: { en: 'Harbor Grand Tour', pt: 'Grande Volta de Vale Harbor' },
    subtitle: { en: 'Every district, one lap', pt: 'Cada distrito, uma volta' },
    kind: 'endurance', trackId: 'tk_grand_tour', laps: 2, hub: 'lm_hub_ring',
    category: 4, entryFee: 6000, fieldSize: 8, traffic: 1, allowPits: true,
    weather: { kind: 'random' }, hour: 11,
    requirements: { minIndex: 640 }, unlock: [{ kind: 'category', value: 4 }],
    medals: POS(8, 4, 2, 1),
    rewards: { win: 56000, podium: 30000, finish: 13000, medal: [2800, 5600, 11200, 22400] },
    blurb: { en: 'The whole ring road, twice. Ring, neon, downtown, country and back.',
      pt: 'Todo o anel viário, duas vezes. Anel, neon, centro, campo e de volta.' },
  },
  {
    id: 'ev_crown_final', name: { en: 'The Harbor Crown', pt: 'A Coroa de Vale Harbor' },
    subtitle: { en: 'The decider', pt: 'A decisão' },
    kind: 'circuit', trackId: 'tk_grand_tour', laps: 3, hub: 'lm_hub_ring',
    category: 4, entryFee: 8000, fieldSize: 8, traffic: 0.8, allowPits: true,
    weather: { kind: 'random' }, hour: 16,
    requirements: { minIndex: 680 }, unlock: [{ kind: 'event', eventId: 'ev_grand_tour' }],
    medals: POS(8, 3, 2, 1),
    rewards: { win: 110000, podium: 56000, finish: 22000, medal: [5000, 10000, 20000, 42000], unlockVehicle: 'proto_h' },
    storyBeat: true,
    blurb: { en: 'Three laps of the Grand Tour with the whole city watching. Win this and the Harbor Works name means something again.',
      pt: 'Três voltas da Grande Volta com a cidade inteira assistindo. Vença e o nome Harbor Works volta a significar algo.' },
  },
];

const BY_ID = new Map(EVENTS.map((e) => [e.id, e]));
export const eventById = (id) => BY_ID.get(id);
export function requireEvent(id) {
  const e = BY_ID.get(id);
  if (e) return e;
  console.warn(`[data] unknown event "${id}"`);
  return EVENTS[0];
}
export const isLapped = (kind) => kind === 'circuit' || kind === 'grid' || kind === 'endurance' || kind === 'special';
export const isTimed = (kind) => kind === 'timeTrial';

export const ACHIEVEMENTS = [
  { id: 'a_first_win', name: { en: 'First Blood', pt: 'Primeiro Sangue' }, blurb: { en: 'Win your first race.', pt: 'Vença sua primeira corrida.' }, stat: 'racesWon', value: 1, reward: 600 },
  { id: 'a_ten_wins', name: { en: 'Regular', pt: 'Figurinha Carimbada' }, blurb: { en: 'Win ten races.', pt: 'Vença dez corridas.' }, stat: 'racesWon', value: 10, reward: 2600 },
  { id: 'a_podium_20', name: { en: 'Consistent', pt: 'Constante' }, blurb: { en: 'Finish on the podium twenty times.', pt: 'Suba ao pódio vinte vezes.' }, stat: 'podiums', value: 20, reward: 4000 },
  { id: 'a_clean_5', name: { en: 'Not a Scratch', pt: 'Sem um Arranhão' }, blurb: { en: 'Finish five races without touching anything.', pt: 'Termine cinco corridas sem tocar em nada.' }, stat: 'cleanRaces', value: 5, reward: 3200 },
  { id: 'a_speed_250', name: { en: 'Two Fifty', pt: 'Duzentos e Cinquenta' }, blurb: { en: 'Reach 250 km/h.', pt: 'Atinja 250 km/h.' }, stat: 'topSpeed', value: 250, reward: 3000 },
  { id: 'a_drift_5k', name: { en: 'Sideways', pt: 'De Lado' }, blurb: { en: 'Drift five kilometres in total.', pt: 'Derrape cinco quilômetros no total.' }, stat: 'driftDistance', value: 5000, reward: 2800 },
  { id: 'a_distance_100', name: { en: 'Local Knowledge', pt: 'Conhece a Cidade' }, blurb: { en: 'Drive a hundred kilometres.', pt: 'Dirija cem quilômetros.' }, stat: 'distanceRaced', value: 100000, reward: 3400 },
  { id: 'a_earn_250k', name: { en: 'In the Black', pt: 'No Azul' }, blurb: { en: 'Earn 250 000 credits.', pt: 'Ganhe 250 000 créditos.' }, stat: 'moneyEarned', value: 250000, reward: 6000 },
  { id: 'a_fastest_10', name: { en: 'Pace Setter', pt: 'Dita o Ritmo' }, blurb: { en: 'Set ten fastest laps.', pt: 'Marque dez voltas mais rápidas.' }, stat: 'fastestLaps', value: 10, reward: 4200 },
  { id: 'a_repairs', name: { en: 'Keeps It Running', pt: 'Mantém Rodando' }, blurb: { en: 'Spend 60 000 on repairs and servicing.', pt: 'Gaste 60 000 em reparos e revisões.' }, stat: 'repairsPaid', value: 60000, reward: 3600 },
];
