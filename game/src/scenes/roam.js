// Free roam: the city with nothing to win. Weather and time move on their
// own, the traffic goes about its business, and the car wears the same way
// it does in a race — just more slowly.

import { DriveWorld } from './drive.js';
import { blankInput } from '../sim/vehicle.js';
import { activeCar } from '../career/profile.js';
import { UI, mix } from '../palette.js';
import { t } from '../i18n.js';
import { FONT_TINY } from '../render.js';
import { clamp01, clockTime } from '../util.js';
import { REGIONS } from '../world.js';
import { drawSpeedometer, drawBrakeBar } from '../ui/hud.js';
import { bar, hintBar, panel } from '../ui/widgets.js';
import { PauseScene } from './pause.js';
import { PhotoScene } from './photo.js';

export class FreeRoamScene {
  constructor() {
    this.id = 'roam';
    this.world = null;
    this.age = 0;
    this.region = null;
    this.regionAge = 99;
  }

  enter(game) {
    const p = game.profile;
    const car = activeCar(p);
    if (!car) { game.pop(); return; }
    this.world = new DriveWorld(game, {
      seed: `roam:${p.day}`, hour: p.roam?.hour ?? p.hour ?? 14,
      traffic: 1, dynamicWeather: true,
    });
    this.world.wearScale = 0.45;
    this.carUid = car.uid;
    const sim = this.world.makeCar(1, car, p.name);
    sim.isPlayer = true;
    const start = p.roam?.x !== undefined
      ? { x: p.roam.x, y: p.roam.y, heading: p.roam.heading }
      : spawnPoint(game.city);
    this.world.addCar(sim, start.x, start.y, start.heading);
    this.world.setPlayer(sim);
    this.sim = sim;
    game.audio.music.play('roam', 0.3);
    game.audio.ambience.setBed('city');
  }

  exit(game) {
    const p = game.profile;
    if (p && this.sim) {
      const owned = p.cars.find((c) => c.uid === this.carUid);
      if (owned) this.sim.commitWear(owned);
      p.roam = { x: this.sim.x, y: this.sim.y, heading: this.sim.heading, hour: this.world.env.hour };
      game.save(game.slot);
    }
    this.world?.dispose();
  }

  resume(game) { game.audio.music.play('roam', 0.3); }

  update(dt, game) {
    const input = game.input;
    if (input.justPressed('pause')) {
      game.audio.sfx.ui('open');
      game.push(new PauseScene(), { onQuit: () => game.transition(() => game.pop()), onRestart: () => {} });
      return;
    }
    if (input.justPressed('photo')) {
      game.push(new PhotoScene(), { world: this.world });
      return;
    }
    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      game.transition(() => game.pop());
      return;
    }
    this.age += dt;
    this.regionAge += dt;

    const out = blankInput();
    out.throttle = input.throttleAxis();
    out.brake = input.brakeAxis();
    out.steer = input.steerAxis();
    out.handbrake = input.isDown('handbrake');
    out.nitro = input.isDown('nitro');
    out.shiftUp = input.justPressed('shiftUp');
    out.shiftDown = input.justPressed('shiftDown');
    out.autoGearbox = game.settings.gameplay.transmission === 'auto';
    out.assist = game.settings.gameplay.drivingAssist;
    if (input.justPressed('cameraCycle')) this.world.camera.cycleMode();
    if (input.justPressed('horn')) game.audio.sfx.horn('sport');
    if (input.justPressed('resetCar')) {
      const near = game.city.nearestRoadPoint(this.sim.x, this.sim.y);
      if (near) this.sim.recoverTo(near.x, near.y, near.heading);
    }
    this.world.camera.lookBack = input.isDown('lookBack');

    for (let i = 0; i < 2; i++) this.world.step(dt / 2, out);
    this.world.updateCamera(dt);
    this.world.updateAudio();

    // Announce a district the first time the car enters it.
    const region = REGIONS.find((rg) => {
      const b = rg.bounds;
      return this.sim.x >= b.x && this.sim.x < b.x + b.w && this.sim.y >= b.y && this.sim.y < b.y + b.h;
    });
    if (region && region.id !== this.region) {
      this.region = region.id;
      this.regionAge = 0;
      const p = game.profile;
      if (p && !p.discovered.includes(region.id)) p.discovered.push(region.id);
    }
  }

  render(r, game) {
    if (!this.world) return;
    this.world.draw(r, {});
    const car = this.sim;

    drawSpeedometer(r, r.w - 92, r.h - 102, car.speedKmh, car.gear, car.gearCount, car.rpmFraction, car.vLong < -0.5);
    const bx = 6;
    let by = r.h - 70;
    if (car.physics.nitroCapacity > 0) {
      const nf = clamp01(car.nitroRemaining / Math.max(0.1, car.physics.nitroCapacity));
      r.text(t('hud.nitro'), bx, by, { font: FONT_TINY, color: UI.textDim });
      bar(r, bx, by + 8, 86, 5, nf, car.nitroActive ? UI.text : UI.cyan);
      by += 18;
    }
    drawBrakeBar(r, bx, by, 86, car.brakePercent);
    by += 24;
    r.text(`${t('hud.fuel')} ${car.condition.fuel.toFixed(0)}L`, bx, by, { font: FONT_TINY, color: UI.textDim });

    panel(r, 4, 4, 128, 22, { fill: UI.panelAlt, alpha: 0.82 });
    r.text(t('roam.title'), 9, 7, { font: FONT_TINY, color: UI.amber });
    r.text(`${clockTime(this.world.env.hour)} · ${t(`weather.${this.world.env.weather}`)}`, 9, 16,
      { font: FONT_TINY, color: UI.textDim });

    if (this.regionAge < 3.5 && this.region) {
      const region = REGIONS.find((x) => x.id === this.region);
      const fade = clamp01(Math.min(this.regionAge * 2, (3.5 - this.regionAge) * 1.5));
      r.text(t(`region.${region.id}`), r.w / 2, 40,
        { align: 'center', scale: 2, color: UI.text, shadow: UI.ink, alpha: fade });
    }
    hintBar(r, [['P', t('roam.photo')], ['T', t('roam.reset')],
      ['C', t('roam.camera')], ['ESC', t('common.back')]]);
    void mix;
  }
}

function spawnPoint(city) {
  const lm = city.landmark('lm_hub_downtown');
  if (lm) {
    const near = city.nearestRoadPoint(lm.x, lm.y);
    if (near) return near;
  }
  const road = city.roads[0];
  const p = road.points[1] ?? road.points[0];
  return { x: p.x, y: p.y, heading: 0 };
}
