/**
 * Every string the game shows lives here, in both languages. The pixel font
 * carries the accented capitals Portuguese needs, so nothing falls back to a
 * system typeface.
 */

export type Language = 'en' | 'pt';

export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'ENGLISH' },
  { id: 'pt', label: 'PORTUGUÊS (BR)' },
];

const STRINGS = {
  // menu chrome
  play: ['PLAY', 'JOGAR'],
  settings: ['SETTINGS', 'AJUSTES'],
  back: ['BACK', 'VOLTAR'],
  controls: ['CONTROLS', 'CONTROLES'],
  sound: ['SOUND', 'SOM'],
  howTo: ['HOW TO PLAY', 'COMO JOGAR'],
  language: ['LANGUAGE', 'IDIOMA'],
  selectCar: ['SELECT CAR', 'ESCOLHA O CARRO'],
  selectTrack: ['SELECT CIRCUIT', 'ESCOLHA O CIRCUITO'],
  selectWeather: ['SELECT CONDITIONS', 'ESCOLHA O CLIMA'],
  raceSetup: ['RACE SETUP', 'AJUSTE DA CORRIDA'],
  competition: ['COMPETITION', 'COMPETIÇÃO'],
  tournament: ['TOURNAMENT', 'TORNEIO'],
  practice: ['FREE PRACTICE', 'TREINO LIVRE'],
  practiceShort: ['PRACTICE', 'TREINO'],
  bestLap: ['BEST', 'MELHOR'],
  lastLap: ['LAST', 'ÚLTIMA'],
  noLapYet: ['--:--', '--:--'],
  practiceHint: [
    'The track to yourself: no rivals, no flag, laps timed.',
    'A pista só para você: sem rivais, sem bandeirada, voltas cronometradas.',
  ],
  bracket: ['BRACKET', 'CHAVEAMENTO'],
  groupStage: ['GROUP STAGE', 'FASE DE GRUPOS'],
  group: ['GROUP', 'GRUPO'],
  phaseSix: ['SIX CARS', 'SEIS CARROS'],
  phaseFour: ['FOUR CARS', 'QUATRO CARROS'],
  phaseFinal: ['FINAL', 'FINAL'],
  advances: ['ADVANCES', 'AVANÇA'],
  // The % is filled in with the number of cars that go through.
  advancesN: ['TOP % ADVANCE', 'OS % MELHORES AVANÇAM'],
  eliminated: ['ELIMINATED', 'ELIMINADO'],
  through: ['THROUGH', 'CLASSIFICADO'],
  entrants: ['ENTRANTS', 'INSCRITOS'],
  startTournament: ['ENTER THE TOURNAMENT', 'ENTRAR NO TORNEIO'],
  tournamentChampion: ['TOURNAMENT CHAMPION', 'CAMPEÃO DO TORNEIO'],
  winnerTakesAll: ['WINNER TAKES ALL', 'QUEM VENCER LEVA'],
  youAreOut: ['YOUR RUN ENDS HERE', 'SUA CAMPANHA ACABA AQUI'],
  outBlurb: [
    'Only the cars above the line go through. Yours did not.',
    'Só passam os carros acima do corte. O seu não passou.',
  ],
  footOut: ['ENTER BACK TO MENU', 'ENTER VOLTA AO MENU'],
  otherGroup: ['OTHER GROUP', 'OUTRO GRUPO'],
  tournamentBlurb: [
    'Twelve entries, four rounds, one survivor. Every race is three laps.',
    'Doze inscritos, quatro fases, um sobrevivente. Toda corrida tem três voltas.',
  ],
  finalWarning: [
    'The final runs in the dark and the wet against the hardest AI in the game.',
    'A final é no escuro e no molhado contra a IA mais dura do jogo.',
  ],
  championship: ['CHAMPIONSHIP', 'CAMPEONATO'],
  calendar: ['SEASON CALENDAR', 'CALENDÁRIO'],
  round: ['ROUND', 'ETAPA'],
  laps: ['LAPS', 'VOLTAS'],
  points: ['POINTS', 'PONTOS'],
  pts: ['PTS', 'PTS'],
  driver: ['DRIVER', 'PILOTO'],
  standings: ['STANDINGS', 'CLASSIFICAÇÃO'],
  raceResult: ['RACE RESULT', 'RESULTADO DA ETAPA'],
  raceCol: ['RACE', 'ETAPA'],
  footSeason: ['ENTER START SEASON   ESC BACK', 'ENTER COMEÇA   ESC VOLTA'],
  finalStandings: ['FINAL STANDINGS', 'CLASSIFICAÇÃO FINAL'],
  nextRound: ['NEXT ROUND', 'PRÓXIMA ETAPA'],
  startSeason: ['START SEASON', 'COMEÇAR TEMPORADA'],
  continueRace: ['ENTER CONTINUE    ESC SAVE AND EXIT', 'ENTER CONTINUA    ESC SALVA E SAI'],
  seasonChampion: ['SEASON CHAMPION', 'CAMPEÃO DA TEMPORADA'],
  youFinished: ['YOU FINISHED', 'VOCÊ TERMINOU'],
  roundEasy: ['EASY', 'FÁCIL'],
  roundMedium: ['MEDIUM', 'MÉDIO'],
  roundHard: ['DIFFICULT', 'DIFÍCIL'],
  seasonBlurb: [
    'Three rounds, one grid of six, points at every flag.',
    'Três etapas, um grid de seis, pontos a cada bandeirada.',
  ],
  fieldWarning: [
    'The championship field races harder than a single race.',
    'O grid do campeonato corre mais forte que numa corrida avulsa.',
  ],
  draft: ['DRAFT', 'VÁCUO'],
  opponents: ['OPPONENTS', 'ADVERSÁRIOS'],
  difficulty2: ['AI DIFFICULTY', 'DIFICULDADE DA IA'],
  easy: ['EASY', 'FÁCIL'],
  normal: ['NORMAL', 'NORMAL'],
  hard: ['HARD', 'DIFÍCIL'],
  startRace: ['START RACE', 'COMEÇAR'],
  gridPreview: ['ON THE GRID', 'NO GRID'],
  easyBlurb: [
    'Rivals hold back and wander off line. Room to learn the circuit.',
    'Os rivais seguram o ritmo e saem do traçado. Espaço para aprender a pista.',
  ],
  normalBlurb: [
    'Rivals race their own line at a fair pace. The default fight.',
    'Os rivais correm no ritmo justo. A briga padrão.',
  ],
  hardBlurb: [
    'Rivals carry more speed, hold a tight line and spend nitro early.',
    'Os rivais carregam mais velocidade, seguram o traçado e gastam nitro cedo.',
  ],
  tagline: [
    '6 CARS   3 CIRCUITS   CHAMPIONSHIP',
    '6 CARROS   3 CIRCUITOS   CAMPEONATO',
  ],

  // footers
  footMain: ['ARROWS MOVE   ENTER SELECT', 'SETAS MOVEM   ENTER SELECIONA'],
  footPick: ['ARROWS MOVE   ENTER NEXT   ESC BACK', 'SETAS MOVEM   ENTER AVANÇA   ESC VOLTA'],
  footStart: [
    'UP DOWN PICK   LEFT RIGHT ADJUST   ENTER START   ESC BACK',
    'CIMA BAIXO ESCOLHE   ESQ DIR AJUSTA   ENTER COMEÇA   ESC VOLTA',
  ],
  footSelect: ['ARROWS MOVE   ENTER SELECT   ESC BACK', 'SETAS MOVEM   ENTER SELECIONA   ESC VOLTA'],
  footBack: ['ESC BACK', 'ESC VOLTA'],
  footSound: [
    'UP DOWN PICK   LEFT RIGHT ADJUST   ESC BACK',
    'CIMA BAIXO ESCOLHE   ESQ DIR AJUSTA   ESC VOLTA',
  ],
  footPause: ['ARROWS MOVE   ENTER SELECT   ESC RESUME', 'SETAS MOVEM   ENTER SELECIONA   ESC VOLTA'],

  // sound settings
  master: ['MASTER', 'GERAL'],
  effects: ['EFFECTS', 'EFEITOS'],
  engine: ['ENGINE', 'MOTOR'],
  mute: ['MUTE', 'MUDO'],
  on: ['ON', 'LIG'],
  off: ['OFF', 'DES'],

  // car stats
  speed: ['SPEED', 'VELOC'],
  accel: ['ACCEL', 'ACELER'],
  grip: ['GRIP', 'ADERÊNCIA'],
  nitro: ['NITRO', 'NITRO'],
  brakes: ['BRAKES', 'FREIOS'],
  gears: ['GEARS', 'MARCHAS'],
  gear: ['GEAR', 'MARCHA'],
  tank: ['TANK', 'TANQUE'],
  boost: ['BOOST', 'IMPULSO'],

  // track facts
  surface: ['SURFACE', 'PISO'],
  length: ['LENGTH', 'EXTENSÃO'],
  corners: ['CORNERS', 'CURVAS'],
  width: ['WIDTH', 'LARGURA'],
  difficulty: ['DIFFICULTY', 'DIFICULDADE'],
  asphalt: ['ASPHALT', 'ASFALTO'],
  dirt: ['DIRT', 'TERRA'],
  visibility: ['VISIBILITY', 'VISIBILIDADE'],

  // pause menu
  paused: ['PAUSED', 'PAUSADO'],
  resume: ['CONTINUE', 'CONTINUAR'],
  toMenu: ['RETURN TO MAIN MENU', 'VOLTAR AO MENU'],

  // race hud and messages
  lap: ['LAP', 'VOLTA'],
  pos: ['POS', 'POS'],
  kmh: ['KM/H', 'KM/H'],
  go: ['GO!', 'VAI!'],
  recovering: ['RECOVERING', 'RETORNANDO'],
  finished: ['FINISHED', 'CHEGOU EM'],
  results: ['RESULTS', 'RESULTADO'],
  resultsHint: ['ENTER MENU    R RESTART', 'ENTER MENU    R REINICIA'],
  skipHint: ['ENTER TO CONTINUE', 'ENTER PARA SEGUIR'],
  record: ['RECORD', 'RECORDE'],
  newRecord: ['NEW!', 'NOVO!'],
  noRecord: ['NO RECORD YET', 'SEM RECORDE AINDA'],
  recordSet: ['LAP RECORD', 'RECORDE DE VOLTA'],
  mapOn: ['MAP ON', 'MAPA LIGADO'],
  mapOff: ['MAP OFF', 'MAPA DESLIGADO'],

  // victory
  champion: ['CHAMPION', 'CAMPEÃO'],
  secondPlace: ['SECOND PLACE', 'SEGUNDO LUGAR'],
  thirdPlace: ['THIRD PLACE', 'TERCEIRO LUGAR'],
  trophy: ['TROPHY', 'TROFÉU'],
  silverMedal: ['SILVER MEDAL', 'MEDALHA DE PRATA'],
  bronzeMedal: ['BRONZE MEDAL', 'MEDALHA DE BRONZE'],

  // controls page
  keyAccelerate: ['ACCELERATE', 'ACELERAR'],
  keyBrake: ['BRAKE / REVERSE', 'FREAR / RÉ'],
  keyLeft: ['STEER LEFT', 'VIRAR ESQUERDA'],
  keyRight: ['STEER RIGHT', 'VIRAR DIREITA'],
  keyNitro: ['NITRO BOOST', 'IMPULSO DE NITRO'],
  keyDrift: ['HANDBRAKE DRIFT', 'FREIO DE MÃO'],
  keyRestart: ['RESTART RACE', 'REINICIAR CORRIDA'],
  keyPause: ['PAUSE MENU', 'MENU DE PAUSA'],
  keyMap: ['TRACK MAP ON / OFF', 'LIGA / DESLIGA O MAPA'],
  // Gamepad, listed on the controls page once a pad has been used.
  gamepadTitle: ['GAMEPAD', 'CONTROLE'],
  padStick: ['LEFT STICK', 'ANALÓGICO ESQ'],
  padTriggerR: ['RT', 'RT'],
  padTriggerL: ['LT', 'LT'],
  padButtonA: ['A', 'A'],
  padButtonB: ['B', 'B'],
  padButtonX: ['X', 'X'],
  padButtonY: ['Y', 'Y'],
  padStart: ['START', 'START'],
  padDpad: ['D-PAD', 'DIRECIONAL'],
  gamepadSteer: ['STEER LEFT AND RIGHT', 'VIRAR PARA OS LADOS'],
  gamepadThrottle: ['ACCELERATE', 'ACELERAR'],
  gamepadBrake: ['BRAKE / REVERSE', 'FREAR / RÉ'],
  gamepadNitro: ['NITRO BOOST', 'IMPULSO DE NITRO'],
  gamepadDrift: ['HANDBRAKE DRIFT', 'FREIO DE MÃO'],
  gamepadMenu: ['MOVE IN THE MENUS', 'NAVEGAR NOS MENUS'],
  gamepadSelect: ['SELECT', 'SELECIONAR'],
  gamepadBack: ['BACK', 'VOLTAR'],
  gamepadPause: ['PAUSE MENU', 'MENU DE PAUSA'],
  gamepadReady: ['GAMEPAD CONNECTED', 'CONTROLE CONECTADO'],
  // Saved campaigns.
  continueRun: ['CONTINUE', 'CONTINUAR'],
  startOver: ['START OVER', 'COMEÇAR DE NOVO'],
  savedRun: ['SAVED RUN', 'CAMPANHA SALVA'],
  savedRound: ['SAVED AT ROUND', 'SALVO NA ETAPA'],
  savedPhase: ['SAVED AT', 'SALVO EM'],
  savedWith: ['WITH', 'COM O'],
  saveNote: [
    'Your run is saved after every race, so you can come back to it.',
    'Sua campanha é salva depois de cada corrida, então dá para voltar nela.',
  ],
  overwriteNote: [
    'Starting over drops the saved run.',
    'Começar de novo descarta a campanha salva.',
  ],
  // On-screen pads, shown on the controls page once a finger has been used.
  touchTitle: ['ON-SCREEN PADS', 'CONTROLES NA TELA'],

  // Steering settings: which on-screen control drives the car, and how sharp.
  steering: ['STEERING', 'DIREÇÃO'],
  steerControl: ['CONTROL', 'CONTROLE'],
  steerStick: ['ANALOG STICK', 'ANALÓGICO'],
  steerWheel: ['STEERING WHEEL', 'VOLANTE'],
  steerArrows: ['ARROWS', 'SETAS'],
  steerSensitivity: ['SENSITIVITY', 'SENSIBILIDADE'],
  steerStickNote: [
    'A PAD THAT SPRINGS TO YOUR THUMB. SLIDE SIDEWAYS FOR LOCK.',
    'UM PAD QUE NASCE SOB O POLEGAR. DESLIZE PARA OS LADOS PARA ESTERÇAR.',
  ],
  steerWheelNote: [
    'TURN THE RIM LIKE A REAL WHEEL. LET GO AND IT CENTRES ITSELF.',
    'GIRE O ARO COMO UM VOLANTE DE VERDADE. AO SOLTAR, ELE VOLTA SOZINHO AO CENTRO.',
  ],
  steerArrowsNote: [
    'TWO KEYS. HOLD ONE AND THE LOCK WINDS ON; LET GO AND IT UNWINDS.',
    'DUAS TECLAS. SEGURE UMA E O ESTERÇO AUMENTA; AO SOLTAR, ELE VOLTA.',
  ],
  steerSensNote: [
    'HOW MUCH LOCK THE CONTROL ASKS FOR. LOWER IS STEADIER, HIGHER IS SHARPER.',
    'QUANTO ESTERÇO O CONTROLE PEDE. MENOR É MAIS ESTÁVEL, MAIOR É MAIS DIRETO.',
  ],
  steerPreview: ['TRY IT HERE', 'EXPERIMENTE AQUI'],
  padWheel: ['WHEEL', 'VOLANTE'],
  padArrows: ['ARROWS', 'SETAS'],
  touchWheel: ['TURN, AND IT CENTRES ITSELF', 'GIRE, E ELE VOLTA AO CENTRO'],
  touchArrows: ['HOLD TO WIND THE LOCK ON', 'SEGURE PARA AUMENTAR O ESTERÇO'],
  padLeft: ['LEFT PAD', 'ANALÓGICO ESQ'],
  padGas: ['GAS PEDAL', 'ACELERADOR'],
  padBrake: ['BRAKE PEDAL', 'FREIO'],
  padBoost: ['BOLT', 'RAIO'],
  padDrift: ['SKID', 'DERRAPADA'],
  padPause: ['II', 'II'],
  touchSteer: ['STEER LEFT AND RIGHT', 'VIRAR PARA OS LADOS'],
  touchThrottle: ['HOLD TO ACCELERATE', 'SEGURE PARA ACELERAR'],
  touchBrake: ['BRAKE, THEN REVERSE', 'FREIA E DEPOIS DÁ RÉ'],
  touchNitro: ['NITRO BOOST', 'IMPULSO DE NITRO'],
  touchDrift: ['HANDBRAKE DRIFT', 'FREIO DE MÃO'],
  touchPause: ['PAUSE MENU, TOP RIGHT', 'MENU DE PAUSA, CANTO SUP.'],
} as const;

export type StringKey = keyof typeof STRINGS;

/** Multi-line pages, kept apart because they are wrapped as blocks. */
const PAGES: Record<'howTo', [string[], string[]]> = {
  howTo: [
    [
      'THREE LAPS AGAINST FIVE RIVALS. FIRST TO THE',
      'CHEQUERED LINE WINS.',
      '',
      'GRASS IS SLOW: KEEP TWO WHEELS ON THE ROAD. STAY',
      'OFF IT FOR THREE SECONDS AND THE MARSHALS PUT',
      'YOU BACK, WITH LESS POWER FOR A MOMENT.',
      '',
      'DIRT AND RAIN CUT YOUR GRIP, SO BRAKE EARLIER',
      'AND LET THE CAR ROTATE BEFORE THE THROTTLE.',
      '',
      'HOLD SHIFT TO BURN NITRO. THE BAR BOTTOM LEFT IS',
      'YOUR TANK; IT REFILLS WHEN YOU LET GO.',
      '',
      'TAP SPACE MID-CORNER TO SWING THE BACK OUT.',
      'AT NIGHT YOU ONLY SEE WHAT THE HEADLIGHTS DO.',
      '',
      'THE BOX SHIFTS ITSELF: WATCH THE GEAR IN THE DIAL',
      'AND FEEL THE PAUSE ON EACH CHANGE.',
      'BRAKING WEARS THE BRAKES DOWN FROM 100%; THE',
      'LOWER THE BAR, THE LONGER YOU NEED TO STOP.',
      '',
      'COMPETITION RUNS THREE ROUNDS FOR POINTS, AND',
      'THAT FIELD RACES HARDER THAN A SINGLE RACE.',
      '',
      'ON A PHONE THE CONTROLS COME UP BY THEMSELVES:',
      'THE LEFT PAD STEERS, THE TWO PEDALS ON THE RIGHT',
      'ARE GAS AND BRAKE, THE BOLT IS NITRO AND THE',
      'SKID IS THE HANDBRAKE.',
    ],
    [
      'TRÊS VOLTAS CONTRA CINCO RIVAIS. QUEM CRUZAR A',
      'BANDEIRADA PRIMEIRO VENCE.',
      '',
      'A GRAMA SEGURA O CARRO: FIQUE NA PISTA. TRÊS',
      'SEGUNDOS FORA E OS FISCAIS DEVOLVEM VOCÊ AO',
      'TRAÇADO, COM MENOS FORÇA POR UM INSTANTE.',
      '',
      'TERRA E CHUVA TIRAM ADERÊNCIA: FREIE ANTES E',
      'DEIXE O CARRO GIRAR ANTES DE ACELERAR.',
      '',
      'SEGURE SHIFT PARA USAR O NITRO. A BARRA NO CANTO',
      'MOSTRA O TANQUE; ELE ENCHE QUANDO VOCÊ SOLTA.',
      '',
      'TOQUE ESPAÇO NA CURVA PARA JOGAR A TRASEIRA.',
      'À NOITE VOCÊ SÓ VÊ O QUE O FAROL ALCANÇA.',
      '',
      'O CÂMBIO TROCA SOZINHO: VEJA A MARCHA NO PAINEL',
      'E SINTA A PAUSA A CADA TROCA.',
      'FREAR GASTA OS FREIOS A PARTIR DE 100%; QUANTO',
      'MENOR A BARRA, MAIS LONGA FICA A FRENAGEM.',
      '',
      'A COMPETIÇÃO TEM TRÊS ETAPAS POR PONTOS, E ESSE',
      'GRID CORRE MAIS FORTE QUE NUMA CORRIDA AVULSA.',
      '',
      'NO CELULAR OS CONTROLES APARECEM SOZINHOS: O',
      'ANALÓGICO ESQUERDO VIRA, OS DOIS PEDAIS À',
      'DIREITA SÃO ACELERADOR E FREIO, O RAIO É O NITRO',
      'E A DERRAPADA É O FREIO DE MÃO.',
    ],
  ],
};

let current: Language = 'en';

export function setLanguage(language: Language): void {
  current = language;
}

export function getLanguage(): Language {
  return current;
}

/** Looks up a string in the active language. */
/**
 * Rewrites a hint line for a controller. The hints name keys — ENTER, ESC,
 * SHIFT, SPACE, R — and those names are the same in both languages, so one
 * substitution serves the whole game rather than a second copy of every line.
 */
export function padHints(line: string, pad: boolean): string {
  if (!pad) return line;
  return line
    .replace(/\bENTER\b/g, 'A')
    .replace(/\bESC\b/g, 'B')
    .replace(/\bSHIFT\b/g, 'X')
    .replace(/\bSPACE\b/g, 'Y')
    .replace(/(^|\s)R(\s)/g, '$1SELECT$2');
}

export function t(key: StringKey): string {
  const pair = STRINGS[key];
  return current === 'pt' ? pair[1] : pair[0];
}

export function page(key: keyof typeof PAGES): string[] {
  return PAGES[key][current === 'pt' ? 1 : 0];
}

/** Car and circuit blurbs live with their data, so they are translated here. */
export function pick(en: string, pt: string): string {
  return current === 'pt' ? pt : en;
}

export const ALL_KEYS = Object.keys(STRINGS) as StringKey[];
export const RAW_STRINGS = STRINGS;
