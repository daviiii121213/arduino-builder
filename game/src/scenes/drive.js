// Driving the city.
//
// Shared by free roam and, with a race director attached, by every event.
// It owns the car, the camera, the effects and the traffic; the HUD is drawn
// on top by whoever is using it.

import { Camera, Collisions, Environment, Particles, SkidMarks, Traffic, pickWeather } from '../sim/world-sim.js';
import { Car, blankInput, freshCondition, freshDamage } from '../sim/vehicle.js';
import { applyUpgrades } from '../data/parts.js';
import { requireVehicle } from '../data/vehicles.js';
import { WorldRenderer } from '../render/world.js';
import { PX_PER_M, Rng, clamp, clamp01, lerp } from '../util.js';
import { cleanBlemish, defaultAppearance } from '../art/cars.js';

/**
 * Everything needed to run cars around Vale Harbor. A race director sits on
 * top of this rather than replacing it, so free roam and racing share one
 * physics, one camera and one set of effects.
 */
export class DriveWorld {
  constructor(game, opts = {}) {
    this.game = game;
    this.city = game.city;
    this.renderer = new WorldRenderer(this.city);
    this.collisions = new Collisions(this.city);
    this.particles = new Particles();
    this.skids = new SkidMarks(opts.skidCapacity ?? 1600);
    this.camera = new Camera();
    this.camera.bounds = { x: 0, y: 0, w: this.city.width, h: this.city.height };
    this.camera.shakeScale = game.settings.video.screenShake;
    this.camera.reduceMotion = game.settings.video.reducedMotion;
    this.particles.quality = game.settings.video.effects;

    const rng = new Rng(opts.seed ?? 'roam');
    const weather = opts.weather ?? pickWeather(rng, { kind: 'random' });
    this.env = new Environment(this.city.width, this.city.height, opts.hour ?? 11, weather, `${opts.seed ?? 'roam'}:w`);
    this.env.dynamic = opts.dynamicWeather !== false;

    this.traffic = new Traffic(this.city, { density: opts.traffic ?? 1 }, `${opts.seed ?? 'roam'}:t`);
    this.cars = [];
    this.player = null;
    this.wheelTrack = new Map();
    this.lastContact = new Map();
    this.clock = 0;
    this.events = [];
  }

  /** Builds a live Car from a saved garage car. */
  makeCar(id, owned, label) {
    const def = requireVehicle(owned.vehicleId);
    const physics = applyUpgrades(def.physics, owned.upgrades);
    const condition = { ...owned.condition };
    const car = new Car(id, def, physics, { ...defaultAppearance(), ...owned.appearance },
      { ...cleanBlemish(), ...owned.blemish }, owned.compound, condition, { ...owned.damage }, label);
    car.brakePercent = clamp(Math.round(owned.brakePercent ?? 100), 0, 100);
    car.physics = car.damagedPhysics();
    return car;
  }

  addCar(car, x, y, heading) {
    car.placeAt(x, y, heading);
    this.cars.push(car);
    this.wheelTrack.set(car.id, { x, y });
    return car;
  }

  setPlayer(car) {
    this.player = car;
    car.isPlayer = true;
    this.camera.reset(car.x, car.y);
    this.traffic.prewarm(car.x, car.y);
  }

  /** One fixed step of the whole world. */
  step(dt, playerInput) {
    this.clock += dt;
    this.events.length = 0;
    this.env.update(dt);
    this.collisions.beginFrame();

    // Civilians need to know where the racers are so they can move over.
    this.traffic.racers.length = 0;
    for (const c of this.cars) this.traffic.racers.push({ x: c.x, y: c.y, heading: c.heading });
    if (this.player) {
      this.traffic.cameraX = this.player.x;
      this.traffic.cameraY = this.player.y;
    }
    this.traffic.update(dt, this.env.params.traffic ?? 1, this.env.params.traffic ?? 1);

    for (const car of this.cars) {
      const input = car.isPlayer ? playerInput : (car.aiInput ?? blankInput());
      const sample = this.city.sampleSurface(car.x, car.y);
      const wetness = this.env.wetnessAt(car.x, car.y);
      car.step(dt, input, {
        surface: sample.surface,
        onRoad: sample.onRoad,
        wetness,
        weatherGrip: this.env.params.grip,
        bumpiness: sample.bumpiness,
        crosswind: this.env.crosswind,
        gradient: 0,
        wearScale: this.wearScale ?? 1,
      });
      // Cars running over a wet surface dry the line they use.
      if (car.speed > 8) this.env.dryAt(car.x, car.y, dt * 0.012 * clamp01(car.speed / 40));
      this.collisions.resolveStatic(car, this.city.sampleSurface(car.x, car.y));
      this.spawnEffects(car, dt, sample, wetness);
    }

    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        if (Math.abs(a.x - b.x) > 220 || Math.abs(a.y - b.y) > 220) continue;
        this.collisions.resolveCars(a, b);
      }
    }
    for (const car of this.cars) {
      for (const t of this.traffic.list) {
        if (Math.abs(car.x - t.x) > 200 || Math.abs(car.y - t.y) > 200) continue;
        this.collisions.resolveTraffic(car, t);
      }
    }

    // A car grinding along a wall produces a contact every frame; collapse
    // that into discrete impacts so counters and audio stay sane.
    for (const c of this.collisions.events) {
      const last = this.lastContact.get(c.carId) ?? -99;
      if (this.clock - last < 0.22 && c.severity < 0.5) continue;
      this.lastContact.set(c.carId, this.clock);
      this.events.push({ kind: 'collision', collision: c });
      this.onImpact(c);
    }
    for (const s of this.collisions.scattered) {
      s.prop.x += s.vx * dt * 0.4;
      s.prop.y += s.vy * dt * 0.4;
    }

    this.particles.update(dt);
    this.skids.update(dt, this.env.params.rain);
    this.renderer.step(dt);
  }

  onImpact(c) {
    const quality = this.game.settings.video.effects;
    this.game.audio.sfx.collision(c.severity, c.kind === 'car' || c.kind === 'traffic');
    if (this.player && c.carId === this.player.id) {
      this.camera.shake(4 + c.severity * 22, 0.3 + c.severity * 0.3);
    }
    if (quality === 0) return;
    const n = Math.round(4 + c.severity * 20);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 180 * (0.4 + c.severity);
      this.particles.spawn(c.severity > 0.25 ? 'spark' : 'debris', c.x, c.y,
        Math.cos(a) * sp, Math.sin(a) * sp, 0.2 + Math.random() * 0.4, 0.6 + c.severity);
    }
    if (c.severity > 0.2) this.particles.spawn('flash', c.x, c.y, 0, 0, 0.14, 0.6 + c.severity);
  }

  spawnEffects(car, dt, sample, wetness) {
    const quality = this.game.settings.video.effects;
    if (quality === 0) return;
    const surf = sample.surface;
    const speed = car.speed;
    const slip = Math.abs(car.slipAngle);
    const spinning = car.wheelSpin > 0.1;
    const loose = surf === 'dirt' || surf === 'gravel' || surf === 'grass' || surf === 'sand';

    // Skid marks and tyre smoke while the tyres are actually sliding.
    const track = this.wheelTrack.get(car.id) ?? { x: car.x, y: car.y };
    if ((slip > 0.18 || spinning) && speed > 5 && !loose) {
      const intensity = clamp01(slip * 2.4 + car.wheelSpin);
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      const half = car.def.physics.trackWidth * PX_PER_M * 0.5;
      for (const side of [-1, 1]) {
        const ox = -sin * half * side;
        const oy = cos * half * side;
        this.skids.add(track.x + ox, track.y + oy, car.x + ox, car.y + oy, intensity * 0.9, 3);
      }
      if (quality === 2 && Math.random() < intensity * 0.8) {
        this.particles.spawn('tyreSmoke', car.x - cos * 14, car.y - sin * 14,
          (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, 0.6 + Math.random() * 0.5, 0.8 + intensity);
      }
      if (car.isPlayer) this.game.audio.sfx.scrape(intensity * 0.5);
    }
    track.x = car.x; track.y = car.y;
    this.wheelTrack.set(car.id, track);

    // Dust and gravel on loose surfaces.
    if (loose && speed > 4 && Math.random() < clamp01(speed / 30)) {
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      this.particles.spawn(surf === 'grass' ? 'dust' : 'dust', car.x - cos * 16, car.y - sin * 16,
        -cos * speed * 6 + (Math.random() - 0.5) * 50, -sin * speed * 6 + (Math.random() - 0.5) * 50,
        0.5 + Math.random() * 0.6, 0.8);
      if (quality === 2 && Math.random() < 0.4) {
        this.particles.spawn('gravel', car.x - cos * 14, car.y - sin * 14,
          -cos * speed * 14 + (Math.random() - 0.5) * 120, -sin * speed * 14 + (Math.random() - 0.5) * 120, 0.5);
      }
    }

    // Spray in the wet.
    if (wetness > 0.2 && speed > 8 && quality === 2 && Math.random() < wetness) {
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      this.particles.spawn('spray', car.x - cos * 18, car.y - sin * 18,
        -cos * speed * 7 + (Math.random() - 0.5) * 60, -sin * speed * 7 + (Math.random() - 0.5) * 60,
        0.4 + Math.random() * 0.4, 0.7 + wetness);
    }

    // Exhaust and nitrous flame.
    if (quality === 2 && speed < 30 && Math.random() < 0.08) {
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      this.particles.spawn('exhaust', car.x - cos * 22, car.y - sin * 22, -cos * 20, -sin * 20, 0.7);
    }
    if (car.nitroActive) {
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      this.particles.spawn('flame', car.x - cos * 24, car.y - sin * 24,
        -cos * 120 + (Math.random() - 0.5) * 40, -sin * 120 + (Math.random() - 0.5) * 40, 0.16, 1);
    }

    // Car events that need sound.
    for (const e of car.events) {
      if (e.kind === 'shift') this.game.audio.sfx.gearShift(e.up);
      else if (e.kind === 'blowoff') this.game.audio.sfx.blowoff(e.value);
      else if (e.kind === 'nitroStart') this.game.audio.sfx.nitro();
    }
    void dt;
  }

  /** Keeps each car's engine voice in step with its revs. */
  updateAudio() {
    const listener = this.player ?? this.cars[0];
    if (!listener) return;
    for (const car of this.cars) {
      const d = Math.hypot(car.x - listener.x, car.y - listener.y);
      const volume = car.isPlayer ? 1 : clamp01(1 - d / 1400) * 0.5;
      if (volume <= 0.01) continue;
      const voice = this.game.audio.voiceFor(car.id, car.def.sound);
      voice.update({
        rpm: car.rpm, throttle: car.input.throttle ?? 0, rpmFraction: car.rpmFraction,
        boost: car.boost, volume,
      });
    }
  }

  updateCamera(dt) {
    const car = this.player ?? this.cars[0];
    if (!car) return;
    this.camera.update(dt, {
      x: car.x, y: car.y, heading: car.heading, speed: car.speed,
      slip: car.slipAngle, accelG: car.longG,
    });
  }

  draw(r, opts = {}) {
    this.renderer.draw(r, this.camera, this.env, this.cars, this.traffic,
      this.particles, this.skids, {
        effects: this.game.settings.video.effects,
        vignette: this.game.settings.video.vignette,
        ...opts,
      });
    if (this.game.settings.video.speedLines) this.drawSpeedLines(r);
  }

  /** Streaks at the edge of the screen, which is most of the sense of speed. */
  drawSpeedLines(r) {
    const car = this.player;
    if (!car) return;
    const s = clamp01((car.speedKmh - 110) / 150);
    if (s <= 0.01) return;
    const ctx = r.ctx;
    ctx.strokeStyle = `rgba(232,238,247,${s * 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const k = (i * 97) % 1000 / 1000;
      const edge = i % 2 === 0 ? -1 : 1;
      const x = r.w / 2 + edge * (r.w * 0.3 + k * r.w * 0.22);
      const y = ((k * r.h * 1.3) + this.clock * (700 + k * 500) * s) % (r.h + 60) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 18 + s * 34);
    }
    ctx.stroke();
  }

  dispose() {
    this.game.audio.releaseVoices();
  }
}

export { blankInput, freshCondition, freshDamage, lerp };
