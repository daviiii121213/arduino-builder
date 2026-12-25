// A race.
//
// Owns the world, the director and the HUD. The player drives; everything
// else — wear, damage, fuel, the weather, the standings — is the simulation
// running underneath and is carried back into the career when it ends.

import { DriveWorld } from './drive.js';
import { RaceDirector, getTrackRoute, parEventTime } from '../sim/race.js';
import { buildField } from '../career/field.js';
import { blankInput } from '../sim/vehicle.js';
import { activeCar, carIndex } from '../career/profile.js';
import { requireEvent } from '../data/events.js';
import { pickWeather } from '../sim/world-sim.js';
import { Rng, clamp01 } from '../util.js';
import { UI } from '../palette.js';
import { t, say } from '../i18n.js';
import { drawRaceHud } from '../ui/hud.js';
import { PauseScene } from './pause.js';
import { ResultsScene } from './results.js';

export class RaceScene {
  constructor() {
    this.id = 'race';
    this.world = null;
    this.director = null;
    this.eventId = null;
    this.carUid = null;
    this.finalLapAge = 99;
    this.ended = false;
    this.endTimer = 0;
    this.handedOver = false;
  }

  enter(game, payload) {
    const p = game.profile;
    this.eventId = payload?.eventId;
    const event = requireEvent(this.eventId);
    const car = payload?.car ?? activeCar(p);
    this.carUid = car?.uid ?? null;

    const track = getTrackRoute(game.city, event.trackId);
    if (!track) {
      game.toast('This layout could not be built.', 'warning', 'bad');
      game.transition(() => game.pop());
      return;
    }

    const seed = `${event.id}:${p?.day ?? 1}`;
    const rng = new Rng(`${seed}:w`);
    const weather = pickWeather(rng, event.weather);
    this.world = new DriveWorld(game, {
      seed, weather, hour: event.hour ?? 12,
      traffic: event.traffic ?? 0.5, dynamicWeather: false,
    });
    // Wear accumulates faster in a race than in free roam, so a long event
    // genuinely costs the player something.
    this.world.wearScale = 1.6;

    const playerCar = this.world.makeCar(1, car, p?.name ?? 'YOU');
    playerCar.isPlayer = true;
    const field = buildField({
      event, track, difficulty: p?.difficulty ?? game.settings.gameplay.difficulty,
      playerIndex: carIndex(car), seed,
      wetness: this.world.env.averageWetness, looseShare: track.looseShare,
    }, playerCar, p?.name ?? 'YOU');

    this.director = new RaceDirector({
      event, track, laps: event.laps ?? 1,
      difficulty: p?.difficulty ?? 'medium',
      category: event.category,
      parIndex: carIndex(car),
    }, this.world);
    this.director.stage(field);
    this.playerRaceCar = playerCar;

    game.audio.music.play(event.hour >= 20 || event.hour < 5 ? 'raceNight' : 'race', 0.6);
    game.audio.ambience.setBed(regionBed(track.def.region));
    this.par = parEventTime(track, carIndex(car), event.laps ?? 1);
  }

  exit(game) {
    this.world?.dispose();
    void game;
  }

  resume(game) {
    game.audio.music.play(this.director?.config.event.hour >= 20 ? 'raceNight' : 'race', 0.6);
  }

  update(dt, game) {
    const input = game.input;
    if (input.justPressed('pause') && !this.ended) {
      game.audio.sfx.ui('open');
      game.push(new PauseScene(), { onQuit: () => this.quit(game), onRestart: () => this.restart(game) });
      return;
    }
    if (!this.world || !this.director) return;

    const playerInput = this.readInput(game);
    // The simulation runs at a fixed 120 Hz regardless of the frame rate, so
    // the physics is identical on every machine.
    const sub = 2;
    for (let i = 0; i < sub; i++) this.director.update(dt / sub, playerInput);
    this.world.updateCamera(dt);
    this.world.updateAudio();
    this.finalLapAge += dt;

    for (const e of this.director.events) this.handleEvent(e, game);

    if (this.director.complete && !this.ended) {
      this.ended = true;
      this.endTimer = 2.2;
    }
    if (this.ended) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.finish(game);
    }
  }

  readInput(game) {
    const input = game.input;
    const s = game.settings.gameplay;
    const out = blankInput();
    out.throttle = input.throttleAxis();
    out.brake = input.brakeAxis();
    out.steer = input.steerAxis();
    out.handbrake = input.isDown('handbrake');
    out.nitro = input.isDown('nitro');
    out.shiftUp = input.justPressed('shiftUp');
    out.shiftDown = input.justPressed('shiftDown');
    out.autoGearbox = s.transmission === 'auto';
    out.assist = s.drivingAssist;
    if (input.justPressed('cameraCycle')) this.world.camera.cycleMode();
    this.world.camera.lookBack = input.isDown('lookBack');
    if (input.justPressed('horn')) game.audio.sfx.horn('sport');
    if (input.justPressed('resetCar')) {
      const p = this.director.player;
      if (p) this.director.recoverToTrack(p);
    }
    return out;
  }

  handleEvent(e, game) {
    const sfx = game.audio.sfx;
    const player = this.director.player;
    switch (e.kind) {
      case 'countdown': sfx.countdown(e.value); break;
      case 'go': sfx.countdown(0); break;
      case 'checkpoint': sfx.checkpoint(); break;
      case 'lap':
        if (player && e.entrantId === player.id) {
          sfx.lap(this.director.fastestBy === player.id);
          if (e.value === this.director.targetLaps() - 1) this.finalLapAge = 0;
        }
        break;
      case 'pitEnter': if (player && e.entrantId === player.id) sfx.wrench(); break;
      case 'pitDone': if (player && e.entrantId === player.id) sfx.purchase(); break;
      default: break;
    }
  }

  finish(game) {
    // Scene changes are queued and applied next frame, so this scene gets
    // one more update after it has asked to be replaced. Without the guard
    // the result is handed to the career twice.
    if (this.handedOver) return;
    this.handedOver = true;
    const p = game.profile;
    const d = this.director;
    const player = d.player;
    if (!p || !player) { game.transition(() => game.popTo('hub')); return; }
    const owned = p.cars.find((c) => c.uid === this.carUid);
    if (owned) this.playerRaceCar.commitWear(owned);

    const outcome = {
      eventId: this.eventId,
      carUid: this.carUid,
      position: player.position,
      fieldSize: d.entrants.length,
      finished: player.finished && !player.dnf,
      dnf: player.dnf,
      totalTime: player.totalTime,
      bestLap: player.bestLap,
      medal: d.evaluateMedal(),
      distance: this.playerRaceCar.distance,
      topSpeedKmh: player.topSpeed * 3.6,
      driftMetres: player.driftDistance,
      contacts: player.contacts,
      overtakes: player.overtakes,
      pitStops: player.pitStops,
      fuelUsed: this.playerRaceCar.fuelUsed,
      hadFastestLap: d.fastestBy === player.id,
    };
    game.transition(() => game.replace(new ResultsScene(), { outcome, standings: d.standings(), par: this.par }));
  }

  quit(game) {
    // Wear and damage stay with the car: leaving does not undo the laps.
    const p = game.profile;
    const owned = p?.cars.find((c) => c.uid === this.carUid);
    if (owned) this.playerRaceCar.commitWear(owned);
    game.save(game.slot);
    game.transition(() => game.popTo('hub'));
  }

  restart(game) {
    const payload = { eventId: this.eventId, car: game.profile?.cars.find((c) => c.uid === this.carUid) };
    game.transition(() => game.replace(new RaceScene(), payload));
  }

  render(r, game) {
    if (!this.world) { r.clear(UI.ink); return; }
    const showLine = game.settings.gameplay.showRacingLine;
    this.world.draw(r, {
      startLine: startLineOf(this.director.track),
      racingLine: showLine ? racingLinePoints(this.director.track) : null,
    });
    drawRaceHud(r, game, this.director, this.world, { finalLapAge: this.finalLapAge });
    if (this.ended) {
      r.rect(0, 0, r.w, r.h, UI.ink, clamp01(1 - this.endTimer / 2.2) * 0.5);
      const player = this.director.player;
      const text = player?.dnf ? t('results.dnf') : `P${player?.position ?? 1}`;
      r.text(text, r.w / 2, r.h / 2 - 20, { align: 'center', scale: 4, color: UI.amber, shadow: UI.ink });
    }
    if (game.settings.video.showFps) {
      r.text(String(Math.round(game.framesPerSecond)), r.w - 6, r.h - 22, { align: 'right', color: UI.textFaint });
    }
  }
}

function startLineOf(tr) {
  const i = tr.startIndex;
  return { x: tr.route.x[i], y: tr.route.y[i], heading: tr.route.heading[i], half: tr.route.half[i] };
}

let lineCache = new WeakMap();
function racingLinePoints(tr) {
  const hit = lineCache.get(tr);
  if (hit) return hit;
  const route = tr.route;
  const out = new Float32Array(route.count * 2);
  for (let i = 0; i < route.count; i++) {
    const h = route.heading[i];
    out[i * 2] = route.x[i] + Math.sin(h) * tr.line[i];
    out[i * 2 + 1] = route.y[i] - Math.cos(h) * tr.line[i];
  }
  lineCache.set(tr, out);
  return out;
}

function regionBed(region) {
  return { downtown: 'city', nightDistrict: 'night', industrial: 'industrial',
    harbor: 'harbor', rural: 'rural', mountain: 'mountain', highway: 'city' }[region] ?? 'city';
}

export { say };
