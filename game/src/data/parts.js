// Tyres, upgrades, cosmetics, garages and surfaces.
//
// Upgrades change the physics block the simulation reads, so every purchase
// is felt rather than displayed. Each category states its trade-off plainly:
// a bigger turbo really does make the car harder to drive out of a slow
// corner, and sticky tyres really do wear out before the race ends.

import { clamp } from '../util.js';

// ------------------------------------------------------------------- tyres

export const TYRES = {
  road:    { id: 'road',    name: 'Road',         short: 'ROAD', dry: 1.0,  wet: 0.78, relief: 0.55, wear: 0.00042, floor: 0.68, warm: 6,  loose: 0.08, price: 900,  cat: 0 },
  sport:   { id: 'sport',   name: 'Sport',        short: 'SPRT', dry: 1.12, wet: 0.70, relief: 0.4,  wear: 0.00072, floor: 0.6,  warm: 10, loose: 0.02, price: 2200, cat: 1 },
  soft:    { id: 'soft',    name: 'Soft Compound',short: 'SOFT', dry: 1.24, wet: 0.58, relief: 0.22, wear: 0.00135, floor: 0.5,  warm: 14, loose: 0,    price: 4200, cat: 2 },
  hard:    { id: 'hard',    name: 'Hard Compound',short: 'HARD', dry: 1.14, wet: 0.66, relief: 0.3,  wear: 0.00048, floor: 0.72, warm: 20, loose: 0,    price: 3800, cat: 2 },
  inter:   { id: 'inter',   name: 'Intermediate', short: 'INTR', dry: 0.96, wet: 1.02, relief: 0.78, wear: 0.00085, floor: 0.62, warm: 8,  loose: 0.1,  price: 3400, cat: 1 },
  wet:     { id: 'wet',     name: 'Full Wet',     short: 'WET',  dry: 0.80, wet: 1.16, relief: 0.95, wear: 0.00120, floor: 0.58, warm: 6,  loose: 0.12, price: 3600, cat: 1 },
  gravel:  { id: 'gravel',  name: 'Gravel',       short: 'GRVL', dry: 0.92, wet: 0.86, relief: 0.6,  wear: 0.00060, floor: 0.66, warm: 6,  loose: 0.55, price: 3000, cat: 1 },
};

export const TYRE_IDS = Object.keys(TYRES);
export const tyre = (id) => TYRES[id] ?? TYRES.road;
export const TYRE_CHANGE_SECONDS = 6.5;

export function availableTyres(category) {
  return TYRE_IDS.filter((id) => TYRES[id].cat <= category);
}

/**
 * Grip multiplier from the fitted tyre. Wetness hurts every compound; a wet
 * tyre simply cancels most of the penalty. Loose surfaces reverse the order,
 * which is why gravel tyres exist.
 */
export function tyreGrip(def, wetness, condition, warmth, looseness) {
  const w = clamp(wetness, 0, 1);
  const base = def.dry * (1 - w) + def.wet * w;
  const relief = 1 - (1 - def.relief) * w * 0.35;
  const worn = def.floor + (1 - def.floor) * clamp(condition, 0, 1);
  const cold = 0.86 + 0.14 * clamp(warmth, 0, 1);
  const loose = 1 - clamp(looseness, 0, 1) * (0.34 - def.loose * 0.5);
  return base * relief * worn * cold * loose;
}

/** What the brief should advise, given the forecast. */
export function recommendTyre(wetness, looseShare, category) {
  if (looseShare > 0.3) return category >= 1 ? 'gravel' : 'road';
  if (wetness > 0.6) return category >= 1 ? 'wet' : 'road';
  if (wetness > 0.25) return category >= 1 ? 'inter' : 'road';
  if (category >= 2) return 'soft';
  return category >= 1 ? 'sport' : 'road';
}

// ---------------------------------------------------------------- surfaces

export const SURFACES = {
  asphalt:     { id: 'asphalt',     grip: 1.0,  roll: 0.014, bump: 0.06, loose: 0,    dust: 0,    name: { en: 'Asphalt', pt: 'Asfalto' } },
  asphaltWorn: { id: 'asphaltWorn', grip: 0.93, roll: 0.016, bump: 0.18, loose: 0.08, dust: 0.1,  name: { en: 'Worn asphalt', pt: 'Asfalto gasto' } },
  concrete:    { id: 'concrete',    grip: 0.96, roll: 0.015, bump: 0.12, loose: 0,    dust: 0.05, name: { en: 'Concrete', pt: 'Concreto' } },
  cobble:      { id: 'cobble',      grip: 0.85, roll: 0.021, bump: 0.46, loose: 0.05, dust: 0.05, name: { en: 'Cobbles', pt: 'Paralelepípedo' } },
  dirt:        { id: 'dirt',        grip: 0.74, roll: 0.030, bump: 0.42, loose: 0.75, dust: 0.9,  name: { en: 'Dirt', pt: 'Terra' } },
  gravel:      { id: 'gravel',      grip: 0.70, roll: 0.034, bump: 0.5,  loose: 0.9,  dust: 0.8,  name: { en: 'Gravel', pt: 'Cascalho' } },
  grass:       { id: 'grass',       grip: 0.56, roll: 0.055, bump: 0.6,  loose: 0.8,  dust: 0.35, name: { en: 'Grass', pt: 'Grama' } },
  sand:        { id: 'sand',        grip: 0.5,  roll: 0.075, bump: 0.5,  loose: 1,    dust: 1,    name: { en: 'Sand', pt: 'Areia' } },
  metal:       { id: 'metal',       grip: 0.88, roll: 0.013, bump: 0.2,  loose: 0,    dust: 0,    name: { en: 'Steel deck', pt: 'Piso de aço' } },
};
export const surface = (id) => SURFACES[id] ?? SURFACES.asphalt;

// ---------------------------------------------------------------- upgrades

/**
 * Each tier lists its effect as multipliers and additions applied to the base
 * physics. Order never matters because multipliers compose.
 */
const U = (id, icon, name, summary, tradeoff, tiers) => ({ id, icon, name, summary, tradeoff, tiers });
const tier = (level, name, price, cat, blurb, effect, wear) =>
  ({ level, name, price, fromCategory: cat, blurb, effect, wearFactor: wear ?? 1 });

export const UPGRADES = [
  U('engine', 'engine',
    { en: 'Engine', pt: 'Motor' },
    { en: 'Internals, intake and exhaust. More power everywhere.', pt: 'Internos, admissão e escape. Mais potência em tudo.' },
    { en: 'Every stage shortens the time between services.', pt: 'Cada estágio encurta o intervalo entre revisões.' },
    [
      tier(1, { en: 'Stage 1 Intake', pt: 'Admissão Estágio 1' }, 3200, 0, { en: 'Freer intake and a remap. The easy eight per cent.', pt: 'Admissão livre e remap. Os oito por cento fáceis.' }, { mul: { powerKw: 1.06, torqueNm: 1.05 } }, 1.05),
      tier(2, { en: 'Stage 2 Exhaust', pt: 'Escape Estágio 2' }, 7400, 1, { en: 'Full exhaust and cams. It starts to sound serious.', pt: 'Escape completo e comandos. Começa a soar sério.' }, { mul: { powerKw: 1.12, torqueNm: 1.10 }, add: { redlineRpm: 300 } }, 1.12),
      tier(3, { en: 'Stage 3 Head', pt: 'Cabeçote Estágio 3' }, 16500, 2, { en: 'Ported head, lighter valvetrain, higher ceiling.', pt: 'Cabeçote trabalhado, comando leve, teto mais alto.' }, { mul: { powerKw: 1.18, torqueNm: 1.15 }, add: { redlineRpm: 600 } }, 1.22),
      tier(4, { en: 'Forged Bottom End', pt: 'Bloco Forjado' }, 34000, 3, { en: 'Forged rods and pistons. Now it can take the abuse.', pt: 'Bielas e pistões forjados. Agora aguenta o castigo.' }, { mul: { powerKw: 1.24, torqueNm: 1.20 }, add: { redlineRpm: 800 } }, 1.18),
      tier(5, { en: 'Competition Build', pt: 'Preparação de Competição' }, 68000, 4, { en: 'A race engine with a number plate behind it.', pt: 'Um motor de corrida com uma placa atrás.' }, { mul: { powerKw: 1.31, torqueNm: 1.26 }, add: { redlineRpm: 1100 } }, 1.4),
    ]),
  U('turbo', 'turbo',
    { en: 'Forced Induction', pt: 'Sobrealimentação' },
    { en: 'Boost. Enormous mid-range for the money.', pt: 'Pressão. Muito torque médio pelo preço.' },
    { en: 'Bigger turbos arrive later. Slow corners get harder.', pt: 'Turbos maiores chegam mais tarde. Curvas lentas ficam difíceis.' },
    [
      tier(1, { en: 'Boost Controller', pt: 'Controlador de Pressão' }, 2600, 1, { en: 'A little more of what is already there.', pt: 'Um pouco mais do que já existe.' }, { mul: { powerKw: 1.04 }, add: { turbo: 0.1 } }),
      tier(2, { en: 'Upgraded Turbine', pt: 'Turbina Melhorada' }, 8200, 1, { en: 'A bigger hot side and a real shove at four thousand.', pt: 'Lado quente maior e um empurrão de verdade aos quatro mil.' }, { mul: { powerKw: 1.08, torqueNm: 1.07 }, add: { turbo: 0.2, turboLag: 0.1 } }),
      tier(3, { en: 'Big Single', pt: 'Turbo Único Grande' }, 19000, 2, { en: 'Lazy below three, violent above it.', pt: 'Preguiçoso abaixo de três mil, violento acima.' }, { mul: { powerKw: 1.13, torqueNm: 1.12 }, add: { turbo: 0.32, turboLag: 0.24 } }),
      tier(4, { en: 'Twin Scroll', pt: 'Twin Scroll' }, 38000, 3, { en: 'The power of the big single without the wait.', pt: 'A potência do grande sem a espera.' }, { mul: { powerKw: 1.17, torqueNm: 1.17 }, add: { turbo: 0.4, turboLag: -0.1 } }),
      tier(5, { en: 'Compound Charge', pt: 'Sobrealimentação Composta' }, 74000, 4, { en: 'Supercharger below, turbo above. No gap at all.', pt: 'Compressor embaixo, turbo em cima. Sem buraco nenhum.' }, { mul: { powerKw: 1.22, torqueNm: 1.22 }, add: { turbo: 0.5, turboLag: -0.26 } }, 1.15),
    ]),
  U('transmission', 'gearbox',
    { en: 'Transmission', pt: 'Transmissão' },
    { en: 'Closer ratios and faster changes.', pt: 'Relações mais curtas e trocas mais rápidas.' },
    { en: 'Short gears trade top speed for acceleration.', pt: 'Marchas curtas trocam velocidade final por aceleração.' },
    [
      tier(1, { en: 'Short Shifter', pt: 'Alavanca Curta' }, 1800, 0, { en: 'Less travel, quicker hands.', pt: 'Menos curso, mãos mais rápidas.' }, { mul: { shiftTime: 0.9 } }),
      tier(2, { en: 'Close Ratios', pt: 'Relações Curtas' }, 6400, 1, { en: 'Keeps the engine in its band through a corner.', pt: 'Mantém o motor na faixa dentro da curva.' }, { mul: { shiftTime: 0.82, finalDrive: 1.05 } }),
      tier(3, { en: 'Quickshift', pt: 'Troca Rápida' }, 15000, 2, { en: 'Clutchless upshifts. The car barely breathes.', pt: 'Subidas sem embreagem. O carro mal respira.' }, { mul: { shiftTime: 0.6, finalDrive: 1.07 } }),
      tier(4, { en: 'Dual Clutch', pt: 'Dupla Embreagem' }, 32000, 3, { en: 'The next gear is already engaged.', pt: 'A próxima marcha já está engatada.' }, { mul: { shiftTime: 0.38, finalDrive: 1.09 } }),
      tier(5, { en: 'Sequential Race Box', pt: 'Câmbio Sequencial' }, 62000, 4, { en: 'Straight cut, brutal and instant.', pt: 'Dentes retos, brutal e instantâneo.' }, { mul: { shiftTime: 0.24, finalDrive: 1.14 } }, 1.2),
    ]),
  U('tyres', 'tyre',
    { en: 'Wheels & Rubber', pt: 'Rodas e Pneus' },
    { en: 'Wider contact patch, more mechanical grip.', pt: 'Área de contato maior, mais aderência mecânica.' },
    { en: 'Wide rubber costs top speed and wears faster.', pt: 'Pneu largo custa velocidade final e gasta mais rápido.' },
    [
      tier(1, { en: 'Matched Set', pt: 'Jogo Casado' }, 2400, 0, { en: 'Four of the same tyre, properly balanced.', pt: 'Quatro pneus iguais, balanceados direito.' }, { mul: { gripFront: 1.03, gripRear: 1.03 } }),
      tier(2, { en: 'Wider Wheels', pt: 'Rodas Mais Largas' }, 7000, 1, { en: 'An inch wider each end.', pt: 'Uma polegada mais largas de cada lado.' }, { mul: { gripFront: 1.06, gripRear: 1.07, dragArea: 1.02 } }, 1.08),
      tier(3, { en: 'Semi-Slick', pt: 'Semi-Slick' }, 16000, 2, { en: 'Barely legal and it shows in the braking zones.', pt: 'No limite da lei, e dá para ver nas frenagens.' }, { mul: { gripFront: 1.10, gripRear: 1.11, dragArea: 1.03 } }, 1.2),
      tier(4, { en: 'Forged Wheels', pt: 'Rodas Forjadas' }, 31000, 3, { en: 'Less unsprung weight. It changes direction quicker.', pt: 'Menos massa não suspensa. Muda de direção mais rápido.' }, { mul: { gripFront: 1.13, gripRear: 1.14 }, add: { mass: -22 } }, 1.2),
      tier(5, { en: 'Competition Package', pt: 'Pacote de Competição' }, 58000, 4, { en: 'Centre-lock wheels and the stickiest legal compound.', pt: 'Rodas de porca central e o composto mais colante permitido.' }, { mul: { gripFront: 1.17, gripRear: 1.19, dragArea: 1.04 }, add: { mass: -30 } }, 1.35),
    ]),
  U('suspension', 'suspension',
    { en: 'Suspension', pt: 'Suspensão' },
    { en: 'Control over how the weight moves.', pt: 'Controle de como o peso se move.' },
    { en: 'Stiffer setups are quicker on smooth roads and worse on broken ones.', pt: 'Acertos duros são rápidos no liso e ruins no quebrado.' },
    [
      tier(1, { en: 'Lowering Springs', pt: 'Molas Rebaixadas' }, 2200, 0, { en: 'Lower centre of gravity, less roll.', pt: 'Centro de gravidade mais baixo, menos rolagem.' }, { mul: { springRate: 1.12 }, add: { cgHeight: -0.03 } }),
      tier(2, { en: 'Adjustable Dampers', pt: 'Amortecedores Ajustáveis' }, 6800, 1, { en: 'Stops the body floating after a kerb.', pt: 'Impede a carroceria de flutuar depois da zebra.' }, { mul: { springRate: 1.22, damping: 1.14 }, add: { cgHeight: -0.04 } }),
      tier(3, { en: 'Coilovers', pt: 'Coilovers' }, 15500, 2, { en: 'Ride height, spring and damping, all adjustable.', pt: 'Altura, mola e amortecimento, tudo ajustável.' }, { mul: { springRate: 1.36, damping: 1.22, gripFront: 1.03, gripRear: 1.03 }, add: { cgHeight: -0.06 } }),
      tier(4, { en: 'Rose-Jointed Arms', pt: 'Braços com Uniball' }, 30000, 3, { en: 'No rubber left to flex anywhere.', pt: 'Nenhuma borracha sobrando para flexionar.' }, { mul: { springRate: 1.46, damping: 1.3, gripFront: 1.05, gripRear: 1.05 }, add: { cgHeight: -0.07 } }),
      tier(5, { en: 'Active Damping', pt: 'Amortecimento Ativo' }, 56000, 4, { en: 'Reads the road and answers before the body moves.', pt: 'Lê a pista e responde antes da carroceria se mexer.' }, { mul: { springRate: 1.5, damping: 1.5, gripFront: 1.07, gripRear: 1.07 }, add: { cgHeight: -0.08 } }),
    ]),
  U('brakes', 'brakes',
    { en: 'Brakes', pt: 'Freios' },
    { en: 'Shorter stopping distances and pads that survive.', pt: 'Frenagens mais curtas e pastilhas que resistem.' },
    { en: 'Better material lasts far longer, which is most of the value.', pt: 'Material melhor dura muito mais, e é aí que está o valor.' },
    [
      tier(1, { en: 'Performance Pads', pt: 'Pastilhas de Performance' }, 1900, 0, { en: 'Bite from cold and far less fade.', pt: 'Mordida a frio e muito menos fading.' }, { mul: { brakeForce: 1.06, brakeWearRate: 0.95 } }),
      tier(2, { en: 'Grooved Discs', pt: 'Discos Ranhurados' }, 5600, 1, { en: 'Somewhere for the gas and water to go.', pt: 'Caminho para o gás e a água saírem.' }, { mul: { brakeForce: 1.11, brakeWearRate: 0.88 } }),
      tier(3, { en: 'Four-Pot Calipers', pt: 'Pinças de Quatro Pistões' }, 13500, 2, { en: 'Even pressure across a bigger pad.', pt: 'Pressão uniforme numa pastilha maior.' }, { mul: { brakeForce: 1.17, brakeWearRate: 0.80 } }),
      tier(4, { en: 'Big Brake Kit', pt: 'Kit Big Brake' }, 28000, 3, { en: 'Discs that barely notice a long descent.', pt: 'Discos que mal sentem uma descida longa.' }, { mul: { brakeForce: 1.23, brakeWearRate: 0.72 } }),
      tier(5, { en: 'Carbon Ceramic', pt: 'Carbono-Cerâmico' }, 54000, 4, { en: 'Expensive, lighter, and nearly immortal.', pt: 'Caro, mais leve e quase imortal.' }, { mul: { brakeForce: 1.30, brakeWearRate: 0.64 }, add: { mass: -14 } }),
    ]),
  U('aero', 'aero',
    { en: 'Aerodynamics', pt: 'Aerodinâmica' },
    { en: 'Downforce. Grip that grows with speed.', pt: 'Downforce. Aderência que cresce com a velocidade.' },
    { en: 'Wings cost top speed. On a slow street circuit they cost nothing.', pt: 'Asas custam velocidade final. Num circuito lento, não custam nada.' },
    [
      tier(1, { en: 'Front Splitter', pt: 'Splitter Dianteiro' }, 2800, 1, { en: 'Stops the nose going light at speed.', pt: 'Impede a frente de aliviar em alta.' }, { add: { downforce: 0.00006 }, mul: { dragArea: 1.02 } }),
      tier(2, { en: 'Rear Wing', pt: 'Asa Traseira' }, 7600, 1, { en: 'Plants the rear in the fast stuff.', pt: 'Firma a traseira nas rápidas.' }, { add: { downforce: 0.00016 }, mul: { dragArea: 1.07 } }),
      tier(3, { en: 'Flat Floor', pt: 'Assoalho Plano' }, 17000, 2, { en: 'Downforce with almost no drag penalty.', pt: 'Downforce quase sem penalidade de arrasto.' }, { add: { downforce: 0.00026 }, mul: { dragArea: 1.03 } }),
      tier(4, { en: 'Diffuser & Canards', pt: 'Difusor e Canards' }, 33000, 3, { en: 'Works the air leaving the car as well as arriving.', pt: 'Trabalha o ar que sai, não só o que entra.' }, { add: { downforce: 0.00038 }, mul: { dragArea: 1.11 } }),
      tier(5, { en: 'Active Aero', pt: 'Aerodinâmica Ativa' }, 61000, 4, { en: 'Flat on the straight, loaded in the corner.', pt: 'Plana na reta, carregada na curva.' }, { add: { downforce: 0.00054 }, mul: { dragArea: 1.06 } }),
    ]),
  U('weight', 'weight',
    { en: 'Weight Reduction', pt: 'Redução de Peso' },
    { en: 'The upgrade that improves everything at once.', pt: 'A melhoria que melhora tudo de uma vez.' },
    { en: 'A stripped car is louder, harsher and worth less at trade-in.', pt: 'Um carro desmontado é mais barulhento, duro e vale menos na troca.' },
    [
      tier(1, { en: 'Interior Strip', pt: 'Interior Removido' }, 1400, 0, { en: 'Carpets, rear seats and the spare.', pt: 'Carpetes, banco traseiro e o estepe.' }, { add: { mass: -42 } }),
      tier(2, { en: 'Bucket Seats', pt: 'Bancos Concha' }, 4800, 1, { en: 'Lighter, and you stop sliding about.', pt: 'Mais leves, e você para de escorregar.' }, { add: { mass: -78 } }),
      tier(3, { en: 'Polycarbonate Glass', pt: 'Vidros de Policarbonato' }, 11000, 2, { en: 'Scratches if you look at it. Saves a lot.', pt: 'Risca se você olhar. Economiza bastante.' }, { add: { mass: -124, cgHeight: -0.02 } }),
      tier(4, { en: 'Composite Panels', pt: 'Painéis em Compósito' }, 26000, 3, { en: 'Doors and bonnet in carbon.', pt: 'Portas e capô em carbono.' }, { add: { mass: -186, cgHeight: -0.04 } }),
      tier(5, { en: 'Titanium Hardware', pt: 'Fixadores em Titânio' }, 52000, 4, { en: 'Grams everywhere. They add up to kilos.', pt: 'Gramas em tudo. Somam quilos.' }, { add: { mass: -244, cgHeight: -0.04 } }),
    ]),
  U('nitro', 'nitro',
    { en: 'Nitrous', pt: 'Nitro' },
    { en: 'A bottle of overtake, held for when it counts.', pt: 'Um cilindro de ultrapassagem, guardado para quando conta.' },
    { en: 'Heavy, and the engine will not love you for it.', pt: 'Pesado, e o motor não vai gostar.' },
    [
      tier(1, { en: 'Small Shot', pt: 'Cilindro Pequeno' }, 2600, 1, { en: 'Three seconds of someone else’s engine.', pt: 'Três segundos do motor de outra pessoa.' }, { add: { nitroCapacity: 3, nitroBoost: 0.22, mass: 12 } }, 1.1),
      tier(2, { en: 'Standard Bottle', pt: 'Cilindro Padrão' }, 6200, 1, { en: 'Enough for two overtakes a lap.', pt: 'Suficiente para duas ultrapassagens por volta.' }, { add: { nitroCapacity: 5, nitroBoost: 0.3, mass: 18 } }, 1.16),
      tier(3, { en: 'Twin Bottle', pt: 'Cilindro Duplo' }, 14000, 2, { en: 'Longer pull, stronger hit.', pt: 'Puxada mais longa, golpe mais forte.' }, { add: { nitroCapacity: 7, nitroBoost: 0.38, mass: 26 } }, 1.22),
      tier(4, { en: 'Direct Port', pt: 'Injeção Direta' }, 27000, 3, { en: 'Into each runner. Nothing is wasted.', pt: 'Em cada duto. Nada se perde.' }, { add: { nitroCapacity: 9, nitroBoost: 0.46, mass: 24 } }, 1.3),
      tier(5, { en: 'Progressive Controller', pt: 'Controlador Progressivo' }, 49000, 4, { en: 'Ramps the shot so the tyres survive it.', pt: 'Dosa o golpe para os pneus sobreviverem.' }, { add: { nitroCapacity: 11, nitroBoost: 0.52, mass: 22 } }, 1.26),
    ]),
  U('differential', 'gear',
    { en: 'Differential', pt: 'Diferencial' },
    { en: 'Puts the power down out of slow corners.', pt: 'Coloca a potência no chão nas curvas lentas.' },
    { en: 'A tight diff pushes wide on the way in.', pt: 'Um diferencial travado empurra para fora na entrada.' },
    [
      tier(1, { en: 'Rebuilt Diff', pt: 'Diferencial Revisado' }, 2000, 0, { en: 'Fresh plates and the right oil.', pt: 'Discos novos e o óleo certo.' }, { mul: { gripRear: 1.03 } }),
      tier(2, { en: 'Limited Slip', pt: 'Autoblocante' }, 7800, 1, { en: 'Both wheels work on the exit.', pt: 'As duas rodas trabalham na saída.' }, { mul: { gripRear: 1.05, gripFront: 1.02 } }),
      tier(3, { en: 'Adjustable LSD', pt: 'Autoblocante Ajustável' }, 17500, 2, { en: 'Separate lock on power and on overrun.', pt: 'Travamento separado na aceleração e na retomada.' }, { mul: { gripRear: 1.07, gripFront: 1.03 } }),
      tier(4, { en: 'Torque Vectoring', pt: 'Vetorização de Torque' }, 34000, 3, { en: 'Sends drive to the wheel that can use it.', pt: 'Manda tração para a roda que pode usá-la.' }, { mul: { gripRear: 1.09, gripFront: 1.05 } }),
      tier(5, { en: 'Active Centre', pt: 'Central Ativo' }, 58000, 4, { en: 'Splits front to rear as the grip changes.', pt: 'Divide frente e trás conforme a aderência muda.' }, { mul: { gripRear: 1.11, gripFront: 1.07 } }),
    ]),
  U('cooling', 'oil',
    { en: 'Cooling', pt: 'Arrefecimento' },
    { en: 'Keeps the power there on the last lap.', pt: 'Mantém a potência na última volta.' },
    { en: 'Radiators and ducts add drag.', pt: 'Radiadores e dutos aumentam o arrasto.' },
    [
      tier(1, { en: 'Uprated Radiator', pt: 'Radiador Melhorado' }, 1700, 0, { en: 'A bigger core and a proper fan.', pt: 'Colmeia maior e ventoinha decente.' }, { mul: { brakeWearRate: 0.98 } }, 0.94),
      tier(2, { en: 'Oil Cooler', pt: 'Resfriador de Óleo' }, 4600, 1, { en: 'The oil stops thinning out on long runs.', pt: 'O óleo para de afinar em tiradas longas.' }, { mul: { brakeWearRate: 0.95 } }, 0.88),
      tier(3, { en: 'Brake Ducts', pt: 'Dutos de Freio' }, 9800, 2, { en: 'Air straight onto the discs.', pt: 'Ar direto nos discos.' }, { mul: { brakeWearRate: 0.90, dragArea: 1.02 } }, 0.86),
      tier(4, { en: 'Intercooler', pt: 'Intercooler' }, 21000, 3, { en: 'Denser charge, steadier boost.', pt: 'Carga mais densa, pressão mais estável.' }, { mul: { powerKw: 1.03, brakeWearRate: 0.86, dragArea: 1.02 } }, 0.82),
      tier(5, { en: 'Full Cooling Package', pt: 'Pacote Completo' }, 42000, 4, { en: 'Nothing on this car gets hot any more.', pt: 'Nada neste carro esquenta mais.' }, { mul: { powerKw: 1.04, brakeWearRate: 0.80, dragArea: 1.03 } }, 0.74),
    ]),
  U('fuelSystem', 'fuel',
    { en: 'Fuel System', pt: 'Sistema de Combustível' },
    { en: 'A bigger tank and a cleaner burn.', pt: 'Tanque maior e queima mais limpa.' },
    { en: 'Fuel is weight. Carry only what the race needs.', pt: 'Combustível é peso. Carregue só o que a corrida pede.' },
    [
      tier(1, { en: 'Clean Injectors', pt: 'Bicos Limpos' }, 1200, 0, { en: 'Measured delivery, less waste.', pt: 'Entrega medida, menos desperdício.' }, { mul: { fuelBurn: 0.94 } }),
      tier(2, { en: 'High-Flow Pump', pt: 'Bomba de Alta Vazão' }, 4200, 1, { en: 'No starvation under load.', pt: 'Sem falta de pressão sob carga.' }, { mul: { fuelBurn: 0.92, powerKw: 1.01 } }),
      tier(3, { en: 'Larger Tank', pt: 'Tanque Maior' }, 9400, 2, { en: 'One fewer stop, a little more weight.', pt: 'Uma parada a menos, um pouco mais de peso.' }, { add: { fuelCapacity: 22, mass: 10 } }),
      tier(4, { en: 'Fuel Cell', pt: 'Célula de Combustível' }, 19500, 3, { en: 'Safer, lighter and it holds more.', pt: 'Mais segura, mais leve e cabe mais.' }, { add: { fuelCapacity: 34, mass: -6 } }),
      tier(5, { en: 'Race Fuel Package', pt: 'Pacote de Combustível de Corrida' }, 38000, 4, { en: 'High octane and the mapping to use it.', pt: 'Alta octanagem e o mapa para usá-la.' }, { mul: { powerKw: 1.03, fuelBurn: 0.88 }, add: { fuelCapacity: 30 } }),
    ]),
];

const UP_BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));
export const upgradeCategory = (id) => UP_BY_ID.get(id);
export const maxLevel = (id) => (UP_BY_ID.get(id)?.tiers.length ?? 0);
export function tierOf(id, level) {
  const cat = UP_BY_ID.get(id);
  if (!cat || level < 1) return null;
  return cat.tiers[level - 1] ?? null;
}

export function upgradeInvestment(levels) {
  let total = 0;
  for (const cat of UPGRADES) {
    const lv = levels[cat.id] ?? 0;
    for (let i = 0; i < lv; i++) total += cat.tiers[i].price;
  }
  return total;
}

export function upgradeProgress(levels) {
  let installed = 0, total = 0;
  for (const cat of UPGRADES) { installed += levels[cat.id] ?? 0; total += cat.tiers.length; }
  return { installed, total };
}

/**
 * Extra wear the fitted parts cause. Only the highest tier in each category
 * counts, for the same reason its effect does: you replace a turbo, you do
 * not bolt a second one beside it.
 */
export function wearMultiplier(levels) {
  let m = 1;
  for (const cat of UPGRADES) {
    const lv = levels[cat.id] ?? 0;
    if (lv > 0) m *= cat.tiers[lv - 1].wearFactor;
  }
  return clamp(m, 0.5, 2.6);
}

/**
 * Applies the fitted parts to a copy of the base physics block.
 *
 * Each tier states the whole effect of that part, not the step up from the
 * one below, so fitting stage three means the stage-three figure and not
 * stage one times two times three. Stacking them was multiplying a hot hatch
 * up to eleven times its factory power.
 */
export function applyUpgrades(base, levels) {
  const p = { ...base, gearRatios: base.gearRatios.slice() };
  for (const cat of UPGRADES) {
    const lv = levels?.[cat.id] ?? 0;
    if (lv <= 0) continue;
    const e = cat.tiers[Math.min(lv, cat.tiers.length) - 1].effect;
    if (e.mul) for (const k of Object.keys(e.mul)) p[k] = (p[k] ?? 0) * e.mul[k];
    if (e.add) for (const k of Object.keys(e.add)) p[k] = (p[k] ?? 0) + e.add[k];
  }
  // Clamp every derived value so no combination can produce nonsense.
  p.mass = clamp(p.mass, 620, 2600);
  p.powerKw = clamp(p.powerKw, 20, 460);
  p.torqueNm = clamp(p.torqueNm, 40, 760);
  p.gripFront = clamp(p.gripFront, 0.5, 1.66);
  p.gripRear = clamp(p.gripRear, 0.5, 1.66);
  p.brakeForce = clamp(p.brakeForce, 5, 26);
  p.brakeWearRate = clamp(p.brakeWearRate, 0.16, 2.4);
  p.dragArea = clamp(p.dragArea, 0.4, 2.2);
  p.downforce = clamp(p.downforce, 0, 0.0014);
  p.cgHeight = clamp(p.cgHeight, 0.26, 0.8);
  p.turboLag = clamp(p.turboLag, 0.12, 1.4);
  p.shiftTime = clamp(p.shiftTime, 0.05, 0.5);
  p.redlineRpm = clamp(p.redlineRpm, 3500, 11000);
  p.fuelCapacity = clamp(p.fuelCapacity, 20, 160);
  p.fuelBurn = clamp(p.fuelBurn, 0.001, 0.05);
  p.nitroCapacity = clamp(p.nitroCapacity, 0, 14);
  p.nitroBoost = clamp(p.nitroBoost, 0, 0.6);
  p.springRate = clamp(p.springRate, 14000, 90000);
  p.damping = clamp(p.damping, 0.2, 1.1);
  // Shift speeds have to be recomputed: the ratios and final drive moved.
  const shiftRpm = p.redlineRpm * 0.95;
  p.shiftUpSpeeds = p.gearRatios.map((g) => {
    const ratio = g * p.finalDrive;
    return ((shiftRpm * Math.PI * 2) / 60 / ratio) * p.wheelRadius * 3.6;
  });
  return p;
}

// --------------------------------------------------------------- cosmetics

const C = (id, name, price, unlock) => ({ id, name, price, unlock });

export const WHEELS = [
  C('steel', { en: 'Steel Rims', pt: 'Rodas de Aço' }, 0),
  C('hubcap', { en: 'Hubcaps', pt: 'Calotas' }, 180),
  C('fivespoke', { en: 'Five-Spoke', pt: 'Cinco Raios' }, 1100),
  C('mesh', { en: 'Fine Mesh', pt: 'Malha Fina' }, 1400),
  C('spoke10', { en: 'Ten-Spoke', pt: 'Dez Raios' }, 1800),
  C('deepdish', { en: 'Deep Dish', pt: 'Aro Fundo' }, 2200),
  C('split', { en: 'Split Rim', pt: 'Aro Bipartido' }, 2600),
  C('turbofan', { en: 'Turbofan', pt: 'Turbofan' }, 3100, { kind: 'category', value: 2 }),
  C('blade', { en: 'Forged Blade', pt: 'Lâmina Forjada' }, 4800, { kind: 'category', value: 3 }),
  C('race', { en: 'Centre-Lock', pt: 'Porca Central' }, 5600, { kind: 'category', value: 3 }),
];

export const SPOILERS = [
  C('none', { en: 'None', pt: 'Nenhum' }, 0),
  C('lip', { en: 'Lip Spoiler', pt: 'Spoiler Discreto' }, 600),
  C('ducktail', { en: 'Ducktail', pt: 'Rabo de Pato' }, 1200),
  C('wing', { en: 'Pedestal Wing', pt: 'Asa em Pedestal' }, 2400),
  C('gt', { en: 'GT Wing', pt: 'Asa GT' }, 4200, { kind: 'category', value: 2 }),
  C('active', { en: 'Active Wing', pt: 'Asa Ativa' }, 7800, { kind: 'category', value: 4 }),
];

export const BUMPERS = [
  C('stock', { en: 'Factory', pt: 'Original' }, 0),
  C('sport', { en: 'Sport Bumper', pt: 'Para-choque Esportivo' }, 1400),
  C('splitter', { en: 'Splitter Bumper', pt: 'Com Splitter' }, 2600),
  C('rally', { en: 'Rally Guard', pt: 'Protetor de Rali' }, 2100),
  C('aggressive', { en: 'Wide Intake', pt: 'Entrada Larga' }, 3800, { kind: 'category', value: 2 }),
];

export const EXHAUSTS = [
  C('stock', { en: 'Factory', pt: 'Original' }, 0),
  C('sport', { en: 'Sport Can', pt: 'Ponteira Esportiva' }, 700),
  C('dual', { en: 'Twin Exit', pt: 'Saída Dupla' }, 1500),
  C('quad', { en: 'Quad Exit', pt: 'Saída Quádrupla' }, 2800, { kind: 'category', value: 2 }),
  C('side', { en: 'Side Exit', pt: 'Saída Lateral' }, 3400, { kind: 'category', value: 3 }),
];

export const DECALS = [
  C('none', { en: 'None', pt: 'Nenhum' }, 0),
  C('stripes', { en: 'Twin Stripes', pt: 'Faixas Duplas' }, 400),
  C('racing', { en: 'Race Numbers', pt: 'Números de Corrida' }, 650),
  C('flames', { en: 'Flank Flames', pt: 'Chamas Laterais' }, 900),
  C('checker', { en: 'Chequer Band', pt: 'Faixa Quadriculada' }, 850),
  C('works', { en: 'Harbor Works', pt: 'Harbor Works' }, 1800, { kind: 'category', value: 3 }),
];

export const LIGHT_KITS = [
  C('stock', { en: 'Factory', pt: 'Original' }, 0),
  C('halogen', { en: 'Bright Halogen', pt: 'Halógena Forte' }, 500),
  C('amberfog', { en: 'Amber Fogs', pt: 'Faróis Âmbar' }, 900),
  C('xenon', { en: 'Xenon', pt: 'Xênon' }, 2200, { kind: 'category', value: 2 }),
  C('underglow', { en: 'Underglow', pt: 'Neon Inferior' }, 3200, { kind: 'region', value: 'nightDistrict' }),
];

export const TINTS = [
  { id: 'clear', name: { en: 'Clear', pt: 'Transparente' }, value: 0.1, price: 0 },
  { id: 'light', name: { en: 'Light Tint', pt: 'Leve' }, value: 0.3, price: 180 },
  { id: 'medium', name: { en: 'Medium Tint', pt: 'Médio' }, value: 0.5, price: 320 },
  { id: 'dark', name: { en: 'Dark Tint', pt: 'Escuro' }, value: 0.7, price: 520 },
  { id: 'limo', name: { en: 'Blacked Out', pt: 'Blindex' }, value: 0.9, price: 780 },
];

export const COSMETIC_GROUPS = [
  { key: 'paint', label: 'garage.paint', paint: true },
  { key: 'paintSecondary', label: 'garage.paintSecondary', paint: true },
  { key: 'wheel', label: 'garage.wheel', list: WHEELS },
  { key: 'spoiler', label: 'garage.spoiler', list: SPOILERS },
  { key: 'bumper', label: 'garage.bumper', list: BUMPERS },
  { key: 'exhaust', label: 'garage.exhaust', list: EXHAUSTS },
  { key: 'decal', label: 'garage.decal', list: DECALS },
  { key: 'lights', label: 'garage.lights', list: LIGHT_KITS },
  { key: 'tint', label: 'garage.tint', list: TINTS, tint: true },
];

/** One gate check for every cosmetic and paint, so the rules cannot diverge. */
export function unlockMet(unlock, ctx) {
  if (!unlock) return true;
  if (unlock.kind === 'category') return ctx.category >= unlock.value;
  if (unlock.kind === 'region') return ctx.regions.includes(unlock.value);
  return ctx.achievements.includes(unlock.value);
}

// ----------------------------------------------------------------- garages

export const GARAGES = [
  {
    id: 'g_lockup', name: { en: 'Kerrow Street Lock-Up', pt: 'Galpão da Rua Kerrow' },
    place: { en: 'Downtown', pt: 'Centro' }, capacity: 2, price: 0, labour: 1.0, fromCategory: 0,
    interior: 'lockup', bays: 1,
    features: [{ en: 'A roller door and one bare bulb', pt: 'Uma porta de enrolar e uma lâmpada' }],
    blurb: { en: 'His. Now yours. Damp in winter and it leans slightly, but it is a roof.',
      pt: 'Dele. Agora sua. Úmido no inverno e um pouco torto, mas é um teto.' },
  },
  {
    id: 'g_quay', name: { en: 'Fisher Quay Unit', pt: 'Unidade do Cais Fisher' },
    place: { en: 'Industrial', pt: 'Industrial' }, capacity: 4, price: 28000, labour: 0.92, fromCategory: 1,
    interior: 'unit', bays: 2,
    features: [{ en: 'Two bays and a pit', pt: 'Dois boxes e uma vala' },
      { en: 'Free fuel', pt: 'Combustível grátis' }], freeFuel: true,
    blurb: { en: 'A dockside unit with a proper pit and a kettle that works. Everything smells of salt.',
      pt: 'Uma unidade no cais com vala de verdade e uma chaleira que funciona. Tudo cheira a sal.' },
  },
  {
    id: 'g_halide', name: { en: 'Halide Row Workshop', pt: 'Oficina da Halide Row' },
    place: { en: 'Night District', pt: 'Distrito Noturno' }, capacity: 6, price: 86000, labour: 0.84, fromCategory: 2,
    interior: 'workshop', bays: 3,
    features: [{ en: 'Three bays and a two-post lift', pt: 'Três boxes e um elevador' },
      { en: 'Free tyre fitting', pt: 'Montagem de pneus grátis' }], freeTyres: true,
    blurb: { en: 'Under the neon, open all night, and the only place in the city that will balance a wheel at three in the morning.',
      pt: 'Sob o neon, aberta a noite toda, e o único lugar da cidade que balanceia uma roda às três da manhã.' },
  },
  {
    id: 'g_mole', name: { en: 'North Mole Facility', pt: 'Instalação do Molhe Norte' },
    place: { en: 'Harbour', pt: 'Porto' }, capacity: 10, price: 240000, labour: 0.72, fromCategory: 3,
    interior: 'facility', bays: 4,
    features: [{ en: 'Four bays, alignment rig, rolling road', pt: 'Quatro boxes, alinhamento e dinamômetro' },
      { en: 'Free fuel and tyres', pt: 'Combustível e pneus grátis' }], freeFuel: true, freeTyres: true,
    blurb: { en: 'A real race shop on the end of the breakwater. The sort of place his name used to be above the door of.',
      pt: 'Uma oficina de corrida de verdade na ponta do quebra-mar. O tipo de lugar onde o nome dele já esteve na porta.' },
  },
];

const G_BY_ID = new Map(GARAGES.map((g) => [g.id, g]));
export const garageById = (id) => G_BY_ID.get(id);
export function requireGarage(id) { return G_BY_ID.get(id) ?? GARAGES[0]; }
export function totalCapacity(owned) {
  let n = 0;
  for (const id of owned) n += requireGarage(id).capacity;
  return n;
}
export function bestLabour(owned) {
  let best = 1;
  for (const id of owned) best = Math.min(best, requireGarage(id).labour);
  return best;
}
export function hasFacility(owned, key) {
  return owned.some((id) => requireGarage(id)[key] === true);
}
export function garagesForSale(owned, category) {
  return GARAGES.filter((g) => !owned.includes(g.id) && g.price > 0 && category >= g.fromCategory);
}
