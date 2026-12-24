/**
 * The race HUD: what lap, what place, how fast, how much nitro is left, where
 * the car is on the circuit — and, when the flag falls, the result board.
 *
 * It is drawn from a plain view object rather than from the game's own fields,
 * so a screen can be laid out and measured without a race running behind it.
 * Nothing here is placed at a fixed offset: every box comes from `layout.ts`,
 * and the on-screen pads report where they are so the HUD keeps out of them.
 */
import { clamp } from './math';
import { drawText, textWidth } from './font';
import { drawSpeedometer } from './speedo';
import { getWeatherIcons, getTrafficLight } from './icons';
import { mapPos, trackMap } from './minimap';
import { BONE, DIM, INK, segmentBar } from './widgets';
import { ellipsize, fitScale, type Ui } from './layout';
import { padHints, t } from './i18n';
import type { Race } from './race';
import type { RaceCar } from './car';
import type { Championship } from './championship';
import type { Tournament } from './tournament';
import type { TouchControls } from './touch';

/** Everything the HUD draws from. */
export interface HudView {
  race: Race;
  /** Free practice: lap times instead of a field, and no flag. */
  practice: boolean;
  season: Championship | null;
  tournament: Tournament | null;
  /** The pads, so the HUD can read where they are and keep clear of them. */
  touch: TouchControls;
  /** Seconds the result board has been up, for its blinking hint. */
  resultsTimer: number;
  /** Best lap ever set here with this car in this weather, or 0 for none. */
  record: number;
  /** True once this session has beaten that record. */
  recordBeaten: boolean;
  /** The circuit map in the corner; the player can turn it off. */
  showMap: boolean;
  /** True once a controller has been used: hints name its buttons. */
  gamepad: boolean;
}

/** m:ss.hh, or dashes when there is no time yet. */
export function formatLapTime(seconds: number): string {
  if (seconds <= 0) return t('noLapYet');
  // Counted in whole hundredths from the start: working in fractions lets a
  // float error show up as a lap a hundredth quicker than it was.
  const total = Math.round(seconds * 100);
  const minutes = Math.floor(total / 6000);
  const rest = total - minutes * 6000;
  const whole = Math.floor(rest / 100);
  const hundredths = rest % 100;
  const pad = (value: number): string => String(value).padStart(2, '0');
  return minutes > 0 ? `${minutes}:${pad(whole)}.${pad(hundredths)}` : `${whole}.${pad(hundredths)}`;
}

/** Where the map landed last frame, for the tests to check it is clear. */
let mapBox: { x: number; y: number; w: number; h: number; blips: number } | null = null;

export function lastMapBox(): Record<string, number> | null {
  return mapBox;
}

export function drawHud(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  ui: Ui,
  view: HudView,
): void {
  const race = view.race;
  const player = race.player;
  if (!player) return;
  const spec = race.specs[player.carIndex];

  const pad = ui.pad;
  const body = ui.bodyScale;
  const head = Math.min(body + 1, 3);
  const pads = view.touch.active;

  // Top left: what lap, and where in the field. In practice there is no
  // field, so the same corner carries the lap times instead.
  let y = pad;
  // How much of the top corners is spoken for, so the banner can keep clear.
  let leftW = 0;
  const claim = (text: string, scale: number): void => {
    leftW = Math.max(leftW, textWidth(text, { scale }));
  };
  if (view.practice) {
    const lapLine = `${t('lap')} ${Math.max(1, player.lap + 1)}`;
    claim(lapLine, head);
    drawText(g, lapLine, pad, y, { scale: head, color: BONE, shadow: INK });
    y += head * 7 + 3;
    const lastLine = `${t('lastLap')} ${formatLapTime(player.lastLap)}`;
    claim(lastLine, body);
    drawText(g, lastLine, pad, y, { scale: body, color: BONE, shadow: INK });
    y += body * 7 + 2;
    const bestLine = `${t('bestLap')} ${formatLapTime(player.bestLap)}`;
    claim(bestLine, body);
    drawText(g, bestLine, pad, y, { scale: body, color: '#f2c14e', shadow: INK });
    y += body * 7 + 2;
    // The record standing before this session, so a lap can be chased.
    if (view.record > 0) {
      const beaten = view.recordBeaten;
      const recordLine = `${t('record')} ${formatLapTime(view.record)}${beaten ? ` ${t('newRecord')}` : ''}`;
      claim(recordLine, body);
      drawText(g, recordLine, pad, y, {
        scale: body,
        color: beaten ? '#5fd06a' : DIM,
        shadow: INK,
      });
      y += body * 7;
    }
  } else {
    const lapLine = `${t('lap')} ${player.displayLap(race.laps)}/${race.laps}`;
    claim(lapLine, head);
    drawText(g, lapLine, pad, y, { scale: head, color: BONE, shadow: INK });
    y += head * 7 + 2;
    const posLine = `${t('pos')} ${player.position}/${race.cars.length}`;
    claim(posLine, head);
    drawText(g, posLine, pad, y, { scale: head, color: BONE, shadow: INK });
    y += head * 7;
  }

  // With the pads up the top right corner belongs to the pause button.
  const icon = getWeatherIcons()[race.weather.id];
  const rightPad = pad + (pads ? 20 : 0);
  const nameW = Math.max(40, Math.round(w * 0.4) - rightPad);
  const trackLabel = ellipsize(race.track.def.name, nameW, body);
  drawText(g, trackLabel, w - rightPad, pad, {
    scale: body,
    color: BONE,
    shadow: INK,
    align: 'right',
  });
  g.drawImage(icon, w - rightPad - icon.width, pad + body * 7 + 3);
  const rightW = rightPad + Math.max(textWidth(trackLabel, { scale: body }), icon.width);
  const cornersBottom = Math.max(y, pad + body * 7 + 3 + icon.height);

  // The banner is centred between the two corners; where it cannot fit between
  // them it drops below both rather than printing over either.
  const bannerRoom = Math.max(60, w - 2 * Math.max(pad + leftW, rightW) - ui.gap * 2);
  let stripBottom = 0;
  if (view.season) stripBottom = drawSeasonStrip(g, w, player, ui, view.season, bannerRoom, cornersBottom);
  else if (view.tournament) {
    stripBottom = drawTournamentStrip(g, w, ui, view.tournament, bannerRoom, cornersBottom);
  } else if (view.practice) {
    stripBottom = drawLabelStrip(g, w, t('practice'), ui, bannerRoom, cornersBottom);
  }
  // Anything stacked under the lap counter starts below the banner as well,
  // for the screens where the banner had to drop out of the top corner.
  y = Math.max(y, stripBottom);

  // The dial sits in one bottom corner, or under the clock when the pads
  // have taken the bottom of the screen.
  const radius = Math.round(clamp(Math.min(w, h) * 0.13, 18, 52));
  const dialX = w - radius - pad - 4;
  const dialY = pads ? pad + radius + body * 14 + 8 : h - radius - pad - 18;
  drawSpeedometer(g, dialX, dialY, radius, {
    kmh: Math.abs(player.forwardSpeed) * 0.75,
    gear: player.gear,
    gearCount: player.gearCount,
    rpm: player.rpm,
    tint: spec.tint,
  });

  // Gauges stack under the lap counter when the pads are up, and along the
  // bottom otherwise — always clear of the dial.
  const gaugeH = Math.max(8, Math.min(12, body * 6));
  // Worn brakes put a bang in front of the label, so the warning is a mark on
  // the screen and not only a change of colour. The column is measured with it
  // either way, so nothing shifts when the brakes go off.
  const labelW =
    Math.max(
      textWidth(t('nitro'), { scale: body }),
      textWidth(`!${t('brakes')}`, { scale: body }),
    ) + 5;
  const valueW = textWidth('100%', { scale: body }) + 4;
  const barX = pad + labelW;
  // Wherever the dial has gone, the gauges stop short of it: with the pads up
  // both live at the top of the screen, so the bars have to clear it there too.
  const rightLimit = dialX - radius - pad;
  // Capped well short of the room available: a gauge that stretches half the
  // screen reads as a loading bar, not as an instrument.
  const barW = Math.round(clamp(rightLimit - barX - valueW, 40, 110));
  const brakeY = pads ? y + ui.gap + gaugeH + 4 : h - pad - gaugeH;
  const nitroY = brakeY - gaugeH - 4;

  const flashing = player.nitroActive && Math.floor(race.time * 14) % 2 === 0;
  const empty = player.nitroLocked;
  const textOffset = Math.max(0, Math.round((gaugeH - body * 7) / 2));
  drawText(g, t('nitro'), pad, nitroY + textOffset, {
    scale: body,
    color: empty ? '#8a3b3b' : player.nitroActive ? BONE : '#59d8f0',
    shadow: INK,
  });
  // A locked gauge is hatched as well as dimmed: the state does not depend on
  // telling two blues apart.
  segmentBar(
    g,
    barX,
    nitroY,
    barW,
    gaugeH,
    player.nitroRatio,
    flashing ? '#bff6ff' : empty ? '#5c2b2b' : '#59d8f0',
    10,
    empty,
  );
  // Locked means the button does nothing until the tank is back to a quarter,
  // and the bar cannot say that on its own: mark the line it has to reach.
  if (empty) {
    const markX = barX + 2 + Math.round((barW - 4) * 0.25);
    g.fillStyle = BONE;
    g.fillRect(markX, nitroY - 1, 1, gaugeH + 2);
  }
  if (player.nitroActive && barX + barW + 8 <= w) {
    // Little exhaust ticks either side of the gauge while it burns.
    g.fillStyle = flashing ? '#ffd75e' : '#ff9a3c';
    g.fillRect(barX + barW + 3, nitroY + 2, 2, Math.max(2, gaugeH - 4));
    g.fillRect(barX + barW + 6, nitroY + Math.round(gaugeH / 2) - 1, 2, 2);
  }

  // Brake condition, in the same shape as the nitro gauge, colour-coded by
  // the band the brakes are in — and hatched once they are past their best,
  // so the warning is a texture as well as a colour.
  const condition = player.brake;
  const brakeColor =
    condition >= 76
      ? '#5fd06a'
      : condition >= 51
        ? '#c8d84a'
        : condition >= 26
          ? '#f2b33d'
          : condition >= 1
            ? '#e0813f'
            : '#c8332b';
  const worn = condition < 26;
  drawText(g, worn ? `!${t('brakes')}` : t('brakes'), pad, brakeY + textOffset, {
    scale: body,
    color: brakeColor,
    shadow: INK,
  });
  segmentBar(g, barX, brakeY, barW, gaugeH, condition / 100, brakeColor, 10, condition < 51);
  // The number is the one cue that works in any light and any eyes, so it is
  // never dropped: on a narrow screen it moves in over the end of the bar.
  drawText(g, `${condition}%`, Math.min(barX + barW + 4, w - 2 - valueW), brakeY + textOffset, {
    scale: body,
    color: brakeColor,
    shadow: INK,
  });

  mapBox = null;
  if (view.showMap) drawRaceMap(g, w, h, ui, view, y, nitroY);

  if (player.blinking) {
    // Tell the player why the car is flickering and being moved.
    drawText(g, t('recovering'), w / 2, Math.round(h * 0.72), {
      scale: body,
      color: Math.floor(race.time * 6) % 2 === 0 ? '#f2c14e' : BONE,
      shadow: INK,
      align: 'center',
    });
  }

  view.touch.draw(g, player.nitroRatio, player.nitroLocked);
  drawStartSequence(g, w, h, race);
  if (race.over) drawResults(g, w, h, race, ui, view.resultsTimer, view.gamepad);
}

/**
 * The circuit in the corner with a dot per car. It goes under the lap counter
 * on a keyboard, and into the gap the pads leave between the stick and the
 * pedals on a phone — never over either.
 */
function drawRaceMap(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  ui: Ui,
  view: HudView,
  leftBlockBottom: number,
  gaugeTop: number,
): void {
  const race = view.race;
  const def = race.track.def;
  const band = view.touch.freeBand;

  // How much room there is, and where: the pads take the bottom of a phone,
  // so the map moves into the gap they leave rather than shrinking to nothing.
  let boxW: number;
  let boxH: number;
  let x: number;
  let y: number;
  const aspect = def.worldH / def.worldW;
  if (band) {
    boxW = Math.round(clamp(band.w - 6, 38, Math.min(96, w * 0.3)));
    boxH = Math.round(clamp(boxW * aspect, 26, Math.min(h * 0.26, band.h - 4)));
    boxW = Math.round(Math.min(boxW, boxH / aspect));
    x = Math.round(band.x + (band.w - boxW) / 2);
    y = Math.round(band.bottom - boxH);
  } else {
    const room = gaugeTop - ui.gap - (leftBlockBottom + ui.gap);
    boxW = Math.round(clamp(Math.min(w, h) * 0.24, 38, 104));
    boxH = Math.round(clamp(boxW * aspect, 26, Math.min(room, h * 0.3)));
    boxW = Math.round(Math.min(boxW, boxH / aspect));
    x = ui.pad;
    y = Math.round(leftBlockBottom + ui.gap);
    if (boxH < 26 || y + boxH > gaugeTop - ui.gap) return;
  }
  if (boxW < 34 || boxH < 24) return;

  // A dark plate rather than the menu's grass: the map is a reading, not a
  // hole cut in the world the player is driving through.
  const map = trackMap(race.track, boxW, boxH, {
    pad: 4,
    grass: false,
    road: Math.max(2, Math.round(boxW / 26)),
  });
  g.fillStyle = 'rgba(8,10,16,0.62)';
  g.fillRect(x, y, boxW, boxH);
  g.fillStyle = '#4a566e';
  g.fillRect(x, y, boxW, 1);
  g.fillRect(x, y + boxH - 1, boxW, 1);
  g.fillRect(x, y, 1, boxH);
  g.fillRect(x + boxW - 1, y, 1, boxH);
  g.drawImage(map.canvas, x, y);

  mapBox = { x, y, w: boxW, h: boxH, blips: race.cars.length };

  // A dot per car, the player's bigger and ringed so it is found at a glance.
  for (const car of race.cars) {
    const p = mapPos(map, car.pos);
    const px = Math.round(clamp(x + p.x, x + 1, x + boxW - 2));
    const py = Math.round(clamp(y + p.y, y + 1, y + boxH - 2));
    const size = car.isPlayer ? 3 : 2;
    if (car.isPlayer) {
      g.fillStyle = BONE;
      g.fillRect(px - 2, py - 2, size + 2, size + 2);
    }
    g.fillStyle = race.specs[car.carIndex]?.tint ?? BONE;
    g.fillRect(px - 1, py - 1, size, size);
  }
}

/** The gantry lights, centred over the track. */
function drawStartSequence(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  race: Race,
): void {
  const signal = race.startSignal;
  if (signal.kind === 'none') return;
  const cx = Math.round(w / 2);

  // A soft band behind the sequence so it reads over the pack and the tarmac.
  g.fillStyle = 'rgba(8,10,16,0.35)';
  g.fillRect(0, Math.round(h * 0.12), w, Math.round(h * 0.36));

  if (signal.kind === 'go') {
    const flash = Math.floor(race.startTime * 12) % 2 === 0;
    // As big as the screen can take, and never wider than it.
    const scale = Math.round(clamp(Math.min(w / 26, h / 14), 3, 10));
    drawText(g, t('go'), cx, Math.round(h * 0.3 - scale * 3.5), {
      scale,
      color: flash ? '#5fd06a' : BONE,
      shadow: INK,
      align: 'center',
    });
    return;
  }

  const light = getTrafficLight(signal.state);
  const scale = Math.max(1, Math.round(clamp((h * 0.3) / light.height, 1, 4)));
  const lw = light.width * scale;
  const lh = light.height * scale;
  const lx = Math.round(cx - lw / 2);
  const ly = Math.round(h * 0.18);
  g.imageSmoothingEnabled = false;
  g.drawImage(light, lx, ly, lw, lh);

  // A soft glow behind whichever lamp is burning.
  // Fractions of the sprite height where each lamp actually sits.
  const lampY = signal.state === 'green' ? 0.62 : signal.state === 'redYellow' ? 0.41 : 0.19;
  const glow =
    signal.state === 'green' ? '#57e05a' : signal.state === 'redYellow' ? '#ffd53d' : '#ff4438';
  const band = Math.max(6, Math.round(lh * 0.14));
  g.globalAlpha = 0.25;
  g.fillStyle = glow;
  g.fillRect(Math.max(0, lx - 5), Math.round(ly + lh * lampY), Math.min(w, lw + 10), band);
  g.fillRect(
    Math.max(0, lx - 9),
    Math.round(ly + lh * lampY) + 3,
    Math.min(w, lw + 18),
    Math.round(band / 2),
  );
  g.globalAlpha = 1;
}

/**
 * A slim championship strip across the top: the round, the player's points
 * and where those points put them. It sits above the racing surface.
 */
function drawSeasonStrip(
  g: CanvasRenderingContext2D,
  w: number,
  player: RaceCar,
  ui: Ui,
  season: Championship,
  room: number,
  below: number,
): number {
  const rows = season.standings();
  const me = rows.find((row) => row.isPlayer);
  const leader = rows[0];
  const strip = `${t('round')} ${season.roundNumber}/${season.totalRounds}`;
  const mine = `${t('pts')} ${me ? me.points : 0}`;
  const place = me && me.place ? `P${me.place}` : `P${player.position}`;
  const top = leader ? `${leader.name} ${leader.points}` : '';
  return drawLabelStrip(g, w, `${strip}   ${mine}   ${place}${top ? `   ${top}` : ''}`, ui, room, below);
}

/**
 * The banner across the top of the HUD, sized to its text and to the room the
 * lap counter and the circuit name leave it. When that gap is too mean for
 * even the shortest type, the banner goes under both corners instead of over
 * them: a banner is never worth losing the lap count to.
 */
function drawLabelStrip(
  g: CanvasRenderingContext2D,
  w: number,
  text: string,
  ui: Ui,
  room = Math.round(w * 0.74),
  below = 0,
): number {
  const cap = Math.min(room, Math.round(w * 0.74));
  const scale = fitScale(text, cap - 12, ui.bodyScale);
  // Below the smallest type the gap simply is not a place for a banner.
  const fits = textWidth(text, { scale: 1 }) + 12 <= cap;
  const label = ellipsize(text, (fits ? cap : Math.round(w * 0.74)) - 12, scale);
  const width = textWidth(label, { scale }) + 12;
  const height = scale * 7 + 6;
  const x = Math.round(w / 2 - width / 2);
  const y = fits ? Math.round(ui.pad * 0.5) : Math.round(below + ui.gap * 0.5);
  g.fillStyle = 'rgba(8,10,16,0.62)';
  g.fillRect(x, y, width, height);
  g.fillStyle = '#c8332b';
  g.fillRect(x, y, 2, height);
  g.fillStyle = '#f2f0e8';
  g.fillRect(x + width - 2, y, 2, height);
  drawText(g, label, w / 2, y + 3, { scale, color: BONE, shadow: INK, align: 'center' });
  return y + height;
}

function drawTournamentStrip(
  g: CanvasRenderingContext2D,
  w: number,
  ui: Ui,
  tournament: Tournament,
  room: number,
  below: number,
): number {
  const phase = tournament.phase;
  const name =
    phase.id === 'group'
      ? `${t('group')} ${String.fromCharCode(65 + tournament.playerGroup)}`
      : phase.id === 'six'
        ? t('phaseSix')
        : phase.id === 'four'
          ? t('phaseFour')
          : t('phaseFinal');
  const cut =
    phase.id === 'final' ? t('winnerTakesAll') : t('advancesN').replace('%', String(phase.advance));
  return drawLabelStrip(g, w, `${name}   ${cut}`, ui, room, below);
}

/** The classification board, up as soon as the flag falls. */
function drawResults(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  race: Race,
  ui: Ui,
  resultsTimer: number,
  gamepad: boolean,
): void {
  const standings = race.standings();
  const player = race.player;
  const heading = player ? `${t('finished')}  P${player.position}` : t('results');

  const pw = Math.round(clamp(w * 0.62, Math.min(150, w - ui.pad * 2), 280));
  const headScale = fitScale(heading, pw - 16, ui.bodyScale + 1);
  const rowScale = ui.bodyScale;
  const headH = headScale * 7 + 14;
  const maxH = h - ui.pad * 2;
  const rowH = Math.round(
    clamp((maxH - headH - 22) / Math.max(1, standings.length), rowScale * 7 + 2, rowScale * 7 + 6),
  );
  const ph = Math.min(maxH, headH + standings.length * rowH + rowScale * 7 + 14);
  const px = Math.round((w - pw) / 2);
  const py = Math.round((h - ph) / 2);

  g.fillStyle = 'rgba(8,10,16,0.78)';
  g.fillRect(0, 0, w, h);
  g.fillStyle = INK;
  g.fillRect(px - 2, py - 2, pw + 4, ph + 4);
  g.fillStyle = '#232936';
  g.fillRect(px, py, pw, ph);

  drawText(g, heading, px + pw / 2, py + 6, {
    scale: headScale,
    color: BONE,
    shadow: INK,
    align: 'center',
  });
  // Chequered rule under the heading, echoing the start/finish line.
  const ruleY = py + headScale * 7 + 10;
  for (let i = 0; i * 4 < pw - 16; i++) {
    const tile = Math.min(4, pw - 16 - i * 4);
    g.fillStyle = i % 2 === 0 ? BONE : INK;
    g.fillRect(px + 8 + i * 4, ruleY, tile, 2);
    g.fillStyle = i % 2 === 0 ? INK : BONE;
    g.fillRect(px + 8 + i * 4, ruleY + 2, tile, 2);
  }

  const posW = textWidth('8', { scale: rowScale }) + 6;
  const timeW = textWidth('000.0S', { scale: rowScale }) + 6;
  const nameW = Math.max(12, pw - 16 - posW - timeW);
  standings.forEach((car, i) => {
    const y = py + headH + i * rowH;
    if (y + rowScale * 7 > py + ph - 4) return;
    const mine = car.isPlayer;
    const spec = race.specs[car.carIndex];
    drawText(g, `${car.position}`, px + 8, y, { scale: rowScale, color: mine ? BONE : DIM });
    drawText(g, ellipsize(car.name, nameW, rowScale), px + 8 + posW, y, {
      scale: rowScale,
      color: mine ? spec.tint : DIM,
    });
    drawText(g, car.finished ? `${car.finishTime.toFixed(1)}S` : '-', px + pw - 8, y, {
      scale: rowScale,
      color: mine ? BONE : DIM,
      align: 'right',
    });
  });

  if (resultsTimer > 0.8 && Math.floor(resultsTimer * 2) % 2 === 0) {
    const hint = padHints(t('resultsHint'), gamepad);
    drawText(g, ellipsize(hint, pw - 12, rowScale), px + pw / 2, py + ph - rowScale * 7 - 5, {
      scale: rowScale,
      color: BONE,
      align: 'center',
    });
  }
}
