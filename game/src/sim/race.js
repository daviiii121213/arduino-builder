// Track routes, par times, the AI driver and the race director.

import {
  SAMPLE_SPACING, buildRoute, computeRacingLine, computeSpeedProfile,
  lookAheadCurvature, nearestSample, offsetPoint, alongTrack, lateralOffset,
} from '../world.js';
import { PX_PER_M, Rng, clamp, clamp01, damp, dist, lapTime, lerp, wrapAngle } from '../util.js';
import { requireTrack } from '../data/tracks.js';
import { isLapped, isTimed } from '../data/events.js';
import { TYRE_CHANGE_SECONDS, tyre as tyreDef } from '../data/parts.js';
import { blankInput } from './vehicle.js';

// =========================================================================
// Track routes
// =========================================================================

const routeCache = new Map();
export function clearTrackCache() { routeCache.clear(); }

/** Turns a track definition into everything a race needs to run on it. */
export function getTrackRoute(city, trackId) {
  const hit = routeCache.get(trackId);
  if (hit) return hit;
  const def = requireTrack(trackId);
  const built = buildRoute(city, def.junctions, def.closed);
  if (!built.route) {
    console.warn(`[track] ${trackId}:`, built.problems.join(', '));
    return null;
  }
  const route = built.route;
  const line = computeRacingLine(route, { aggression: 0.88, bias: 0 });
  const startIndex = Math.floor(clamp(def.startAt ?? 0, 0, 0.999) * route.count);

  // Checkpoints every ~250 m, which is enough to stop a shortcut without
  // making a sprint feel like a slalom of invisible gates.
  const spacingPx = 2500;
  const count = Math.max(3, Math.round(route.length / spacingPx));
  const checkpoints = [];
  for (let i = 1; i <= count; i++) {
    const idx = (startIndex + Math.round((i / count) * route.count)) % route.count;
    checkpoints.push(route.closed ? idx : Math.min(route.count - 1, startIndex + Math.round((i / count) * (route.count - 1 - startIndex))));
  }
  if (!route.closed) checkpoints[checkpoints.length - 1] = route.count - 1;

  let pit = null;
  if (def.pitAt !== null && def.pitAt !== undefined) {
    const idx = Math.floor(clamp(def.pitAt, 0, 0.999) * route.count);
    const p = { x: 0, y: 0 };
    // Just off the carriageway: close enough that a car on the pit side
    // reaches the box, far enough that the racing line misses it.
    offsetPoint(route, idx, (route.half[idx] + 30) * (def.pitSide ?? 1), p);
    pit = { index: idx, x: p.x, y: p.y, side: def.pitSide ?? 1, radius: 150, speedLimit: 14 };
  }

  let corners = 0;
  for (let i = 1; i < route.count; i++) {
    if (Math.abs(route.curvature[i]) > 0.0022 && Math.abs(route.curvature[i - 1]) <= 0.0022) corners++;
  }

  const minimap = new Float32Array(Math.ceil(route.count / 2) * 2);
  let m = 0;
  for (let i = 0; i < route.count; i += 2) { minimap[m++] = route.x[i]; minimap[m++] = route.y[i]; }

  const tr = {
    def, route, line, startIndex, checkpoints, pit,
    lengthM: route.length / PX_PER_M,
    corners,
    looseShare: route.looseShare,
    climbM: route.climb,
    minimap: minimap.subarray(0, m),
    problems: built.problems,
  };
  routeCache.set(trackId, tr);
  return tr;
}

/** Grid slots behind the start line, two abreast. */
export function gridSlots(tr, count) {
  const out = [];
  const route = tr.route;
  const n = route.count;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 6 + row * 4;
    const idx = route.closed ? ((tr.startIndex - back) % n + n) % n : Math.max(0, tr.startIndex - back);
    const p = { x: 0, y: 0 };
    offsetPoint(route, idx, side * route.half[idx] * 0.4, p);
    out.push({ x: p.x, y: p.y, heading: route.heading[idx], index: idx });
  }
  return out;
}

export function startPoint(tr) {
  const i = tr.startIndex;
  return { x: tr.route.x[i], y: tr.route.y[i], heading: tr.route.heading[i], half: tr.route.half[i] };
}

// =========================================================================
// Par times
// =========================================================================

const parCache = new Map();

/** What a car of a given performance index should lap this layout in. */
export function parLapTime(tr, index) {
  const key = `${tr.def.id}|${Math.round(index / 10) * 10}`;
  const hit = parCache.get(key);
  if (hit !== undefined) return hit;
  const k = clamp(index / 1000, 0.05, 1);
  // Built the same way the drivers' own plans are, including the same
  // allowance for what a tyre really delivers. A par time derived from the
  // paper grip figure is a time nobody can match, which makes every medal
  // on a timed event unreachable.
  const speeds = computeSpeedProfile(tr.route, tr.line, {
    grip: (0.95 + k * 0.6) * 0.82,
    downforcePerKg: k * k * 0.00035,
    accel: (4.4 + k * 9) * 0.8,
    brake: (9 + k * 9) * 0.62,
    topSpeed: 40 + k * 38,
    commitment: 0.95,
  });
  const ds = (tr.route.length / tr.route.count) / PX_PER_M;
  let time = 0;
  for (let i = 0; i < tr.route.count; i++) time += ds / Math.max(3, speeds[i]);
  // A kinematic model still flatters a real lap: it never misses an apex,
  // never queues behind traffic and never has to recover from anything.
  // The factor is set from measured laps across every layout in the game.
  time *= 1.18;
  // A layout may be slower than its geometry alone suggests — a climb, a
  // loose surface, a route through the city's traffic — so each one can
  // carry its own correction rather than the model being bent to fit.
  time *= tr.def.parScale ?? 1;
  parCache.set(key, time);
  return time;
}

export function parEventTime(tr, index, laps) {
  const start = clamp(2200 / Math.max(120, index), 1.6, 6.5);
  return parLapTime(tr, index) * Math.max(1, laps) + start;
}

// =========================================================================
// The AI driver
// =========================================================================

export const DIFFICULTY = {
  easy: { commitment: 0.9, consistency: 0.86, mistakes: 1.7, reaction: 0.1, exit: 0.86, budget: 0.74, start: 0.5 },
  medium: { commitment: 0.95, consistency: 1, mistakes: 1, reaction: 0.05, exit: 0.94, budget: 0.95, start: 0.72 },
  hard: { commitment: 1.02, consistency: 1.18, mistakes: 0.42, reaction: 0, exit: 1, budget: 1.18, start: 0.92 },
};

const STYLES = ['aggressive', 'defensive', 'smooth', 'erratic', 'balanced'];

export function personality(style, rng) {
  const base = {
    style,
    cornering: rng.range(0.82, 0.98),
    power: rng.range(0.8, 1),
    consistency: rng.range(0.7, 0.96),
    aggression: rng.range(0.3, 0.7),
    defence: rng.range(0.3, 0.7),
    reaction: rng.range(0.14, 0.3),
    mistakeRate: rng.range(0.01, 0.05),
    lineBias: rng.spread(0.2),
    nitroEagerness: rng.range(0.2, 0.9),
    discipline: rng.range(0.3, 0.9),
  };
  switch (style) {
    case 'aggressive': base.aggression = rng.range(0.75, 0.98); base.mistakeRate *= 1.5; base.defence = rng.range(0.5, 0.8); break;
    case 'defensive': base.defence = rng.range(0.78, 0.98); base.aggression = rng.range(0.2, 0.45); base.mistakeRate *= 0.7; break;
    case 'smooth': base.consistency = rng.range(0.9, 1); base.mistakeRate *= 0.5; base.cornering = rng.range(0.9, 1); break;
    case 'erratic': base.consistency = rng.range(0.5, 0.78); base.mistakeRate *= 2.4; base.nitroEagerness = rng.range(0.6, 1); break;
    default: break;
  }
  return base;
}

export function blankSurroundings() {
  return {
    aheadGap: Infinity, aheadOffset: 0, aheadSpeed: 0, alongside: 0,
    behindGap: Infinity, behindOffset: 0,
    trafficGap: Infinity, trafficOffset: 0,
    followGap: Infinity, followSpeed: 0,
    wetness: 0, weatherGrip: 1, visibility: 1,
  };
}

export class AiDriver {
  constructor(car, person, difficulty, tr, seed) {
    this.car = car;
    this.p = person;
    this.tune = DIFFICULTY[difficulty] ?? DIFFICULTY.medium;
    this.rng = new Rng(seed);
    this.route = tr.route;
    this.pit = tr.pit;
    this.line = computeRacingLine(this.route, {
      // Not the full width. A line that touches the kerb on every exit has
      // no margin left for the mistakes that make a field interesting, and
      // in a city the kerb has a building just behind it.
      aggression: clamp01(person.cornering * this.tune.commitment) * 0.62,
      bias: person.lineBias,
    });
    this.speeds = this.buildProfile();
    this.sampleIndex = tr.startIndex;
    this.laneOffset = 0;
    this.paceNoise = 1;
    this.paceTimer = 0;
    this.mistakeTimer = 0;
    this.mistakeSteer = 0;
    this.brakeBias = 0;
    this.nitroCooldown = 0;
    this.stuckTimer = 0;
    this.lastProgress = 0;
    this.lastSteerError = 0;
    this.heldSteer = 0;
    this.errorRate = 0;
    this.reactionBuffer = [];
    this.pitIntent = 'none';
    this.plannedPitLap = -1;
    this.pitApproach = false;
    this.input = blankInput();
    this.input.autoGearbox = true;
  }

  buildProfile(wetness = 0, weatherGrip = 1) {
    const p = this.car.physics;
    const t = tyreDef(this.car.compound);
    const compound = lerp(t.dry, t.wet, clamp01(wetness));
    // The kinematic limit a tyre coefficient implies is not what a real car
    // delivers: load transfer takes grip off the inside wheels, and any
    // throttle at all spends part of the friction circle. Planning against
    // the paper figure has the driver committing to corner speeds the car
    // cannot hold, so the plan is made against a fraction of it.
    const REALISM = 0.82;
    const grip = ((p.gripFront + p.gripRear) / 2) * compound * weatherGrip
      * lerp(0.86, 1, clamp01(this.car.condition.tyres)) * REALISM;
    // Commitment is how close to the limit the driver runs, never past it:
    // a profile that asks for more grip than the tyres have does not make a
    // driver quick, it makes them go straight on at every corner.
    const commitment = clamp(
      this.p.cornering * this.tune.commitment * (0.9 + this.p.consistency * 0.12), 0.6, 0.99);
    const driven = p.drivetrain === 'awd' ? 1 : p.drivetrain === 'rwd' ? p.rearBias : 1 - p.rearBias;
    return computeSpeedProfile(this.route, this.line, {
      grip,
      downforcePerKg: (p.downforce * 1000) / p.mass,
      accel: 9.81 * grip * driven * lerp(0.7, 1, this.p.power) * this.tune.exit,
      // Deliberately pessimistic about braking. A profile built on the
      // absolute limit has the driver arriving at the corner still slowing,
      // with the front tyres fully committed to the brakes and nothing left
      // for turning — the car goes straight on at every junction.
      brake: p.brakeForce * lerp(0.82, 1, this.p.cornering) * this.car.brakeEffect * 0.62,
      topSpeed: 130,
      commitment,
    });
  }

  refreshProfile(wetness, weatherGrip) { this.speeds = this.buildProfile(wetness, weatherGrip); }

  /**
   * How far ahead the driver aims.
   *
   * Pure pursuit with a fixed look-ahead cuts corners: on a tight city
   * junction the aim point lands on the far side of the apex, the car turns
   * in early and drives into the building on the inside. The distance has to
   * come down with the radius of what is coming, which is also what a person
   * does — you look further ahead on a straight than through a hairpin.
   */
  lookAheadSamples() {
    const curve = Math.abs(lookAheadCurvature(this.route, this.sampleIndex, 34));
    const radius = curve > 1e-5 ? 1 / curve : 1e5;
    const metres = clamp(9 + this.car.speed * 0.52, 6, Math.min(26, radius / PX_PER_M * 0.75));
    return Math.max(2, Math.round((metres * PX_PER_M) / SAMPLE_SPACING));
  }

  update(dt, s, racing) {
    const car = this.car;
    const route = this.route;
    const n = route.count;
    const per = this.p;
    this.sampleIndex = nearestSample(route, car.x, car.y, this.sampleIndex, 12);

    // Pace variation: how consistent this driver is, in one number.
    this.paceTimer -= dt;
    if (this.paceTimer <= 0) {
      this.paceTimer = 1.6 + this.rng.next() * 3.4;
      const spread = (1 - clamp01(per.consistency * this.tune.consistency)) * 0.09;
      this.paceNoise = 1 + this.rng.spread(spread);
    }

    // Mistakes: a brief wrong input, which is what makes a field human.
    if (this.mistakeTimer <= 0 && this.rng.next() < per.mistakeRate * this.tune.mistakes * dt) {
      this.mistakeTimer = 0.35 + this.rng.next() * 0.85;
      this.mistakeSteer = this.rng.spread(0.5);
      this.brakeBias = this.rng.chance(0.5) ? -0.16 : 0.2;
    }
    if (this.mistakeTimer > 0) {
      this.mistakeTimer -= dt;
      if (this.mistakeTimer <= 0) { this.mistakeSteer = 0; this.brakeBias = 0; }
    }

    this.decideLane(dt, s);

    // Heading for the pit box, the pit lane replaces the racing line: blending
    // the two leaves the car short of the box and it sails straight past.
    this.pitApproach = false;
    if (racing && this.pit && (this.pitIntent === 'wanted' || this.pitIntent === 'inProgress')) {
      const gap = route.closed ? ((this.pit.index - this.sampleIndex) + n) % n : this.pit.index - this.sampleIndex;
      if (gap >= 0 && (gap * SAMPLE_SPACING) / PX_PER_M < 190) this.pitApproach = true;
    }

    const ahead = this.lookAheadSamples();
    let targetIdx = this.sampleIndex + ahead;
    targetIdx = route.closed ? ((targetIdx % n) + n) % n : Math.min(n - 1, targetIdx);
    const target = { x: 0, y: 0 };
    const desiredOffset = this.pitApproach && this.pit
      ? this.pit.side * route.half[targetIdx] * 0.94
      : clamp(this.line[targetIdx] + this.laneOffset, -route.half[targetIdx] * 0.6, route.half[targetIdx] * 0.6);
    offsetPoint(route, targetIdx, desiredOffset, target);

    // Steering. Proportional gain alone, behind a reaction delay, saws at the
    // wheel: the correction always arrives late and overshoots. The gain
    // falls away with speed and a damping term settles it, the way a driver
    // eases off a correction as the nose comes back.
    // Beyond the carriageway the line stops mattering; aim at the middle of
    // the road and get back on it.
    const myLat = lateralOffset(route, this.sampleIndex, car.x, car.y);
    if (Math.abs(myLat) > route.half[this.sampleIndex] * 0.85) {
      offsetPoint(route, targetIdx, 0, target);
    }

    const toTarget = Math.atan2(target.y - car.y, target.x - car.x);
    let steerError = wrapAngle(toTarget - car.heading);
    steerError -= car.slipAngle * lerp(0.35, 1.05, per.cornering) * (racing ? 1 : 0.6);
    const errRate = wrapAngle(steerError - this.lastSteerError) / Math.max(dt, 1e-3);
    this.errorRate = damp(this.errorRate, errRate, 24, dt);
    this.lastSteerError = steerError;
    const gain = lerp(1.9, 0.95, clamp01(car.speed / 52));
    let steer = clamp(steerError * gain + this.errorRate * 0.16, -1, 1) + this.mistakeSteer;
    if (s.visibility < 0.7) steer += this.rng.spread((0.7 - s.visibility) * 0.12);
    steer = clamp(steer, -1, 1);

    // A hand on a wheel cannot snap from lock to lock. Rate-limiting the
    // command is also what keeps the loop stable: with a pure reaction
    // delay in front of a proportional controller, every correction arrives
    // late, overshoots, and the car saws its way off the road.
    const slew = lerp(3.4, 6.2, clamp01(per.consistency)) * (racing ? 1 : 0.6);
    const maxStep = slew * dt;
    const rated = clamp(steer, this.heldSteer - maxStep, this.heldSteer + maxStep);
    // Never ask the front tyres for more slip than they can convert into
    // grip. A driver feels this through the wheel; the AI is told.
    this.input.steer = car.usefulSteer(rated);
    this.heldSteer = this.input.steer;

    // Target speed.
    // Speed is read at the car, not at the steering aim point. The profile
    // already carries a backward pass, so the value at the current sample is
    // "as fast as you may be going here and still make everything ahead";
    // reading it further up the road is reading a speed for a place the car
    // has not reached yet, and the braking always comes too late.
    let targetSpeed = Infinity;
    for (let k = 0; k <= 2; k++) {
      const j = route.closed ? (this.sampleIndex + k) % n : Math.min(n - 1, this.sampleIndex + k);
      if (this.speeds[j] < targetSpeed) targetSpeed = this.speeds[j];
    }
    targetSpeed *= Math.min(1, this.paceNoise);
    targetSpeed *= lerp(1, 0.9, clamp01(s.wetness) * (1 - per.cornering * 0.4));
    targetSpeed *= lerp(1, 0.86, clamp01(1 - s.visibility));
    const curveAhead = Math.abs(lookAheadCurvature(route, this.sampleIndex, 60));
    if (curveAhead < 0.0006) targetSpeed *= lerp(0.97, 1.06, per.power);

    if (s.followGap < 42) {
      const closing = clamp01((42 - s.followGap) / 42);
      // Queue behind a moving civilian. A stopped one is a cone to be driven
      // around, not a reason to sit still: matching its speed would anchor
      // the whole field behind one car waiting at a red light.
      targetSpeed = Math.min(targetSpeed,
        Math.max(s.followSpeed + lerp(14, 2, closing), s.followSpeed < 4 ? 12 : 0));
    }
    if (s.aheadGap < 24 && Math.abs(s.aheadOffset - this.laneOffset) < 34) {
      const close = clamp01((24 - s.aheadGap) / 24);
      targetSpeed = Math.min(targetSpeed, s.aheadSpeed + lerp(9, 0.6, close * (1 - per.aggression * 0.45)));
    }
    if (!racing) targetSpeed = 0;
    if (this.pitApproach && this.pit) {
      const gap = route.closed ? ((this.pit.index - this.sampleIndex) + n) % n : this.pit.index - this.sampleIndex;
      const metres = Math.max(0, (gap * SAMPLE_SPACING) / PX_PER_M);
      targetSpeed = Math.min(targetSpeed,
        lerp(this.pit.speedLimit * 0.82, targetSpeed, clamp01((metres - 25) / 140)));
    }

    // Understeer: the wheel is asking for a corner the car is not taking.
    // A driver feels that through the front end and lifts; without it the
    // AI simply carries on, straight into whatever is on the outside.
    const wanted = Math.abs(this.input.steer);
    if (wanted > 0.25 && car.speed > 8) {
      const span = car.physics.maxSteer * lerp(1, 0.34, clamp01(car.speed / 62));
      const kinematic = (car.speed * Math.tan(Math.abs(car.steerAngle))) / Math.max(0.5, car.physics.wheelbase);
      const washout = clamp01(1 - Math.abs(car.yawRate) / Math.max(0.05, kinematic));
      if (washout > 0.45) targetSpeed = Math.min(targetSpeed, car.speed * lerp(1, 0.86, washout));
      void span;
    }

    const speed = car.speed;
    const error = targetSpeed - speed;
    if (error > 0.6) {
      this.input.throttle = clamp01(error / 6 + 0.25);
      this.input.brake = 0;
    } else if (error < -0.9) {
      this.input.brake = clamp01(-error / 9 + 0.18 + this.brakeBias);
      this.input.throttle = 0;
    } else {
      this.input.throttle = clamp01(0.34 + error * 0.2);
      this.input.brake = 0;
    }
    // Nothing left in the friction circle for cornering if the brakes are
    // still hard on at turn-in, so release them as the wheel goes on.
    const turning = Math.abs(this.input.steer);
    if (turning > 0.3) this.input.brake *= lerp(1, 0.25, clamp01((turning - 0.3) / 0.7));
    // Never brake at a standstill, or the car reverses into the field.
    if (speed < 1.2 && racing) {
      this.input.brake = 0;
      this.input.throttle = Math.max(this.input.throttle, 0.6);
    }

    const tight = Math.abs(lookAheadCurvature(route, this.sampleIndex, 18));
    this.input.handbrake = per.style === 'erratic' && tight > 0.006 && speed > 12 && this.rng.chance(0.02);

    this.nitroCooldown -= dt;
    const wantsNitro = racing && car.nitroRemaining > 0.2 && curveAhead < 0.0009 && speed > 14
      && this.nitroCooldown <= 0
      && (s.behindGap < 24 || s.aheadGap < 32 || this.rng.next() < per.nitroEagerness * 0.5);
    this.input.nitro = wantsNitro;
    if (wantsNitro) this.nitroCooldown = lerp(4.5, 1.2, per.nitroEagerness);

    // Stuck recovery: reverse out and re-aim, then a reset if that fails.
    const progress = route.arc[this.sampleIndex];
    if (racing && speed < 2.2 && Math.abs(progress - this.lastProgress) < 6) this.stuckTimer += dt;
    else this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    this.lastProgress = progress;
    if (this.stuckTimer > 2.4) {
      this.input.throttle = 0;
      this.input.brake = 1;
      this.input.steer = clamp(-steerError * 2, -1, 1);
      if (this.stuckTimer > 4.4) {
        this.stuckTimer = 0;
        const lat = lateralOffset(route, this.sampleIndex, car.x, car.y);
        const p = { x: 0, y: 0 };
        offsetPoint(route, this.sampleIndex,
          clamp(lat, -route.half[this.sampleIndex] * 0.5, route.half[this.sampleIndex] * 0.5), p);
        car.recoverTo(p.x, p.y, route.heading[this.sampleIndex]);
      }
    }

    // Reaction delay applies to the pedals, where a late lift costs time but
    // cannot destabilise anything. Steering is rate-limited instead.
    const delay = per.reaction + this.tune.reaction;
    this.reactionBuffer.push([this.input.throttle, this.input.brake]);
    const held = Math.max(1, Math.round(delay / Math.max(dt, 1e-3)));
    while (this.reactionBuffer.length > held) this.reactionBuffer.shift();
    const pedals = this.reactionBuffer[0];
    if (pedals) { this.input.throttle = pedals[0]; this.input.brake = pedals[1]; }
    this.car.aiInput = this.input;
  }

  decideLane(dt, s) {
    const per = this.p;
    const route = this.route;
    const room = route.half[this.sampleIndex] * 0.42;
    let target = 0;
    if (s.trafficGap < 60) {
      target = (s.trafficOffset >= 0 ? -1 : 1) * room * clamp01((60 - s.trafficGap) / 60);
    }
    if (s.aheadGap < 26 && s.aheadSpeed < this.car.speed + 4) {
      const side = s.aheadOffset >= 0 ? -1 : 1;
      target += side * room * clamp01((26 - s.aheadGap) / 26) * per.aggression;
    }
    if (s.behindGap < 18 && per.defence > 0.4) {
      target += (s.behindOffset >= 0 ? 1 : -1) * room * per.defence * 0.55 * clamp01((18 - s.behindGap) / 18);
    }
    if (s.alongside !== 0) target += -s.alongside * room * 0.5;
    this.laneOffset = damp(this.laneOffset, clamp(target, -room, room), lerp(1.6, 4.2, per.aggression), dt);
  }

  launchThrottle(remaining) {
    const skill = this.tune.start * lerp(0.7, 1.15, this.p.power);
    const early = lerp(0.5, 0.06, skill);
    if (remaining > early) return 0;
    return clamp01(0.7 + skill * 0.3);
  }

  updatePitStrategy(lap, totalLaps, available, fuelFraction, tyreFraction) {
    if (!available || this.pitIntent === 'done' || this.pitIntent === 'inProgress') return;
    if (this.plannedPitLap < 0 && totalLaps >= 6) {
      const mid = totalLaps * lerp(0.42, 0.58, this.p.discipline);
      this.plannedPitLap = Math.max(1, Math.round(mid + this.rng.spread(1)));
    }
    if (fuelFraction < 0.16 || tyreFraction < 0.3 || (this.plannedPitLap > 0 && lap >= this.plannedPitLap)) {
      this.pitIntent = 'wanted';
    }
  }

  beginPit() { this.pitIntent = 'inProgress'; }
  finishPit() { this.pitIntent = 'done'; this.plannedPitLap = -1; }

  chooseTyre(wetness, category) {
    if (this.route.looseShare > 0.3) return 'gravel';
    if (wetness > 0.6) return category >= 1 ? 'wet' : 'road';
    if (wetness > 0.25) return category >= 1 ? 'inter' : 'road';
    if (category >= 2) return this.p.discipline > 0.65 ? 'hard' : 'soft';
    return category >= 1 ? 'sport' : 'road';
  }
}

export { STYLES };

// =========================================================================
// The race director
// =========================================================================

const COUNTDOWN = 4.2;

function newEntrant(id, car, ai, name, accent) {
  return {
    id, car, ai, name, accent,
    isPlayer: car.isPlayer,
    sampleIndex: 0, lapProgress: 0, lap: 0, nextCheckpoint: 0, totalProgress: 0,
    wrongWayTimer: 0, offTrackTimer: 0, stalledTimer: 0, lastProgressCheck: 0, recoveries: 0,
    lapStart: 0, lapTimes: [], bestLap: Infinity, lastLap: Infinity,
    totalTime: 0, finished: false, finishTime: 0, dnf: false,
    position: 0, gapAhead: 0, startReaction: 0, jumpStart: false,
    pitPhase: 'none', pitTimer: 0, pitStops: 0,
    pitRequest: { refuel: false, tyres: null, repair: false },
    topSpeed: 0, driftDistance: 0, contacts: 0, slipstream: 0, overtakes: 0,
  };
}

export class RaceDirector {
  constructor(config, world) {
    this.config = config;
    this.world = world;
    this.track = config.track;
    this.entrants = [];
    this.phase = 'countdown';
    this.clock = -COUNTDOWN;
    this.countdownStep = 99;
    this.events = [];
    this.finishHold = 12;
    this.fastestLap = Infinity;
    this.fastestBy = null;
    this.autopilot = null;
    this.laps = config.laps;
  }

  get player() { return this.entrants.find((e) => e.isPlayer) ?? null; }
  get complete() { return this.phase === 'finished'; }

  stage(field) {
    const slots = gridSlots(this.track, field.length);
    field.forEach((entry, i) => {
      const slot = slots[i] ?? slots[slots.length - 1];
      this.world.addCar(entry.car, slot.x, slot.y, slot.heading);
      const e = newEntrant(entry.car.id, entry.car, entry.ai, entry.name, entry.accent);
      e.sampleIndex = slot.index;
      e.lastProgressCheck = this.track.route.arc[slot.index];
      this.entrants.push(e);
      if (entry.car.isPlayer) this.world.setPlayer(entry.car);
    });
  }

  setAutopilot(ai) { this.autopilot = ai; }

  targetLaps() { return isLapped(this.config.event.kind) ? this.laps : 1; }

  update(dt, playerInput) {
    this.events.length = 0;
    const racing = this.phase === 'racing' || this.phase === 'finishing';

    if (this.phase === 'countdown') {
      this.clock += dt;
      const step = Math.ceil(-this.clock);
      if (step !== this.countdownStep && step >= 0 && step <= 3) {
        this.countdownStep = step;
        this.events.push({ kind: 'countdown', value: step });
      }
      if (this.clock >= 0) {
        this.phase = 'racing';
        this.events.push({ kind: 'go' });
        for (const e of this.entrants) e.lapStart = 0;
      }
    } else if (racing) {
      this.clock += dt;
    }

    // Inputs for everyone who is not the player.
    for (const e of this.entrants) {
      if (e.finished || e.dnf) { e.car.aiInput = blankInput(); continue; }
      if (e.pitPhase === 'serving') {
        const held = blankInput();
        held.brake = 1;
        e.car.aiInput = held;
        continue;
      }
      if (e.isPlayer) continue;
      if (e.ai) {
        e.ai.update(dt, this.sense(e), racing);
        if (this.phase === 'countdown') {
          // Held on the handbrake, not the pedal: the brake pedal at a
          // standstill is how a car is put into reverse.
          const launch = e.ai.launchThrottle(-this.clock);
          e.car.aiInput = { ...e.ai.input, throttle: launch, brake: 0, steer: 0, handbrake: launch <= 0 };
        }
      }
    }

    // The player, or the autopilot standing in for them in a headless test.
    const p = this.player;
    let input = playerInput;
    if (p && this.autopilot) {
      this.autopilot.update(dt, this.sense(p), racing);
      input = this.autopilot.input;
    }
    if (p && this.phase === 'countdown') {
      // The player can build revs against the handbrake, which is what makes
      // a reaction-timed start worth getting right.
      input = { ...blankInput(), throttle: input?.throttle ?? 0, handbrake: true,
        autoGearbox: playerInput?.autoGearbox ?? true };
    }

    this.updateSlipstream();
    this.world.step(dt, input ?? blankInput());

    for (const e of this.entrants) {
      if (e.finished || e.dnf) continue;
      this.trackProgress(e, dt, racing);
      if (racing) this.updatePit(e, dt);
      e.topSpeed = Math.max(e.topSpeed, e.car.speed);
      e.driftDistance = e.car.driftDistance;
    }
    for (const ev of this.world.events) {
      if (ev.kind !== 'collision') continue;
      const e = this.entrants.find((x) => x.id === ev.collision.carId);
      if (e) e.contacts++;
    }

    this.updatePositions();
    if (this.phase === 'finishing') {
      this.finishHold -= dt;
      if (this.finishHold <= 0 || this.entrants.every((e) => e.finished || e.dnf)) {
        for (const e of this.entrants) {
          if (!e.finished && !e.dnf) {
            e.finished = true;
            e.finishTime = this.clock + e.position * 0.4;
            e.totalTime = e.finishTime;
          }
        }
        this.phase = 'finished';
      }
    }
  }

  /** Arc length measured forward from the start line. */
  fromStart(arc) {
    const route = this.track.route;
    const base = route.arc[this.track.startIndex];
    if (!route.closed) return arc;
    const d = arc - base;
    return d >= 0 ? d : d + route.length;
  }

  trackProgress(e, dt, racing) {
    const route = this.track.route;
    const n = route.count;
    const prevIndex = e.sampleIndex;
    e.sampleIndex = nearestSample(route, e.car.x, e.car.y, e.sampleIndex, 12);
    // Progress is measured from the start line, not from wherever the
    // route's own array happens to begin. A car sitting on the grid is just
    // behind the line, so without this it reads as almost a full lap ahead.
    e.lapProgress = this.fromStart(route.arc[e.sampleIndex]);
    // On the grid nobody has crossed the line yet, so a car a few metres
    // behind it should read as behind, not as a lap ahead.
    if (e.lap === 0 && e.nextCheckpoint === 0 && e.lapProgress > route.length * 0.6) {
      e.lapProgress -= route.length;
    }
    e.totalProgress = e.lap * route.length + e.lapProgress;

    // Wrong way: the car's heading against the route's.
    const facing = Math.abs(wrapAngle(e.car.heading - route.heading[e.sampleIndex]));
    if (racing && facing > 2 && e.car.speed > 4) e.wrongWayTimer += dt;
    else e.wrongWayTimer = Math.max(0, e.wrongWayTimer - dt * 2);

    if (!racing) return;

    // Checkpoints, in order, so a shortcut cannot skip one.
    const cps = this.track.checkpoints;
    const wantIdx = cps[e.nextCheckpoint];
    if (wantIdx !== undefined) {
      const passed = route.closed
        ? passedWrapped(prevIndex, e.sampleIndex, wantIdx, n)
        : e.sampleIndex >= wantIdx;
      // Index order alone is not enough: a car that snaps to the far side
      // of a block would collect a gate it never drove to. But the check
      // cannot be proximity alone either — miss the window once and the
      // gate becomes uncollectable, and the event can never be finished.
      // So: near the gate, or demonstrably past it and still on the route.
      const gx = route.x[wantIdx];
      const gy = route.y[wantIdx];
      const reach = Math.max(route.half[wantIdx] * 4, 320);
      const near = (e.car.x - gx) ** 2 + (e.car.y - gy) ** 2 < reach * reach;
      const beyond = !route.closed && e.sampleIndex > wantIdx
        && Math.abs(lateralOffset(route, e.sampleIndex, e.car.x, e.car.y))
          < route.half[e.sampleIndex] * 2;
      if (passed && (near || beyond)) {
        e.nextCheckpoint++;
        if (e.isPlayer) this.events.push({ kind: 'checkpoint', entrantId: e.id, value: e.nextCheckpoint });
        if (e.nextCheckpoint >= cps.length) {
          e.nextCheckpoint = 0;
          this.completeLap(e);
        }
      }
    }

    // A car can be hopelessly lost without ever being stationary: driving
    // in circles in a car park off the side of the road keeps the stall
    // timer at zero for ever. Being far from the carriageway for a while is
    // its own reason to be put back on it.
    const lat = Math.abs(lateralOffset(route, e.sampleIndex, e.car.x, e.car.y));
    if (lat > route.half[e.sampleIndex] * 2.2) {
      e.offTrackTimer += dt;
      if ((!e.isPlayer || this.autopilot) && e.offTrackTimer > 5) {
        this.recoverToTrack(e);
        e.offTrackTimer = 0;
      }
    } else {
      e.offTrackTimer = Math.max(0, e.offTrackTimer - dt * 2);
    }

    // Track recovery, so a stranded car cannot hold up a whole event.
    const along = alongTrack(route, e.sampleIndex, e.car.x, e.car.y);
    if (Math.abs(along - e.lastProgressCheck) > 150 || e.car.speed > 6) {
      e.lastProgressCheck = along;
      e.stalledTimer = 0;
    } else {
      e.stalledTimer += dt;
      if ((!e.isPlayer || this.autopilot) && e.stalledTimer > 3.5) this.recoverToTrack(e);
    }
  }

  recoverToTrack(e) {
    const route = this.track.route;
    const i = e.sampleIndex;
    const p = { x: 0, y: 0 };
    offsetPoint(route, i, 0, p);
    e.car.recoverTo(p.x, p.y, route.heading[i]);
    e.stalledTimer = 0;
    e.recoveries++;
  }

  completeLap(e) {
    const t = this.clock - e.lapStart;
    e.lapStart = this.clock;
    e.lap++;
    if (t > 1) {
      e.lapTimes.push(t);
      e.lastLap = t;
      if (t < e.bestLap) e.bestLap = t;
      if (t < this.fastestLap) {
        this.fastestLap = t;
        this.fastestBy = e.id;
        this.events.push({ kind: 'fastestLap', entrantId: e.id, value: t });
      }
    }
    this.events.push({ kind: 'lap', entrantId: e.id, value: e.lap });
    if (e.lap >= this.targetLaps()) this.finish(e);
  }

  finish(e) {
    e.finished = true;
    e.finishTime = this.clock;
    e.totalTime = this.clock;
    this.events.push({ kind: 'finish', entrantId: e.id });
    if (this.phase === 'racing') {
      this.phase = 'finishing';
      // Give the rest of the field a little time, but not forever.
      this.finishHold = e.isPlayer ? 14 : 30;
    }
  }

  retire(e, reason) {
    e.dnf = true;
    e.finished = true;
    e.dnfReason = reason;
    this.events.push({ kind: 'dnf', entrantId: e.id });
  }

  updatePositions() {
    const order = [...this.entrants].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.totalProgress - a.totalProgress;
    });
    const timed = isTimed(this.config.event.kind);
    for (let i = 0; i < order.length; i++) {
      const e = order[i];
      const was = e.position;
      e.position = i + 1;
      if (was && was > e.position && !e.finished) e.overtakes++;
      if (i === 0) e.gapAhead = 0;
      else {
        const lead = order[i - 1];
        const delta = (lead.totalProgress - e.totalProgress) / PX_PER_M;
        e.gapAhead = delta / Math.max(6, e.car.speed);
      }
    }
    void timed;
  }

  /** What an AI driver can see around it. */
  sense(e) {
    const s = blankSurroundings();
    const route = this.track.route;
    const myProgress = e.totalProgress;
    const myOffset = lateralOffset(route, e.sampleIndex, e.car.x, e.car.y);
    for (const other of this.entrants) {
      if (other === e || other.dnf) continue;
      const delta = (other.totalProgress - myProgress) / PX_PER_M;
      const theirOffset = lateralOffset(route, other.sampleIndex, other.car.x, other.car.y);
      if (delta > 0 && delta < s.aheadGap) {
        s.aheadGap = delta; s.aheadOffset = theirOffset; s.aheadSpeed = other.car.speed;
      } else if (delta < 0 && -delta < s.behindGap) {
        s.behindGap = -delta; s.behindOffset = theirOffset;
      }
      if (Math.abs(delta) < 4.2 && Math.abs(theirOffset - myOffset) < 42) {
        s.alongside = theirOffset > myOffset ? 1 : -1;
      }
    }

    // Civilians. Only the ones actually in the corridor ahead matter: a
    // bearing cone alone picks up the far carriageway and everything waiting
    // on a side street, and a driver who lifted for those never gets anywhere.
    const cosH = Math.cos(e.car.heading);
    const sinH = Math.sin(e.car.heading);
    const corridor = Math.max(30, route.half[e.sampleIndex] * 0.55);
    for (const t of this.world.traffic.list) {
      const dx = t.x - e.car.x;
      const dy = t.y - e.car.y;
      if (dx * dx + dy * dy > 640 * 640) continue;
      const forward = dx * cosH + dy * sinH;
      if (forward <= 0) continue;
      if (Math.abs(-dx * sinH + dy * cosH) > corridor) continue;
      const gap = forward / PX_PER_M;
      if (gap < s.trafficGap) {
        s.trafficGap = gap;
        s.trafficOffset = lateralOffset(route, e.sampleIndex, t.x, t.y);
      }
      if (Math.abs(wrapAngle(t.heading - e.car.heading)) < 1 && gap < s.followGap) {
        s.followGap = gap;
        s.followSpeed = t.speed;
      }
    }

    s.wetness = this.world.env.wetnessAt(e.car.x, e.car.y);
    s.weatherGrip = this.world.env.params.grip;
    s.visibility = this.world.env.params.visibility;
    return s;
  }

  /** Slipstream, recomputed from the field's geometry each frame. */
  updateSlipstream() {
    for (const e of this.entrants) {
      let best = 0;
      for (const other of this.entrants) {
        if (other === e) continue;
        const dx = other.car.x - e.car.x;
        const dy = other.car.y - e.car.y;
        const d = Math.hypot(dx, dy);
        if (d < 30 || d > 620) continue;
        if (Math.abs(wrapAngle(Math.atan2(dy, dx) - e.car.heading)) > 0.34) continue;
        if (Math.abs(wrapAngle(other.car.heading - e.car.heading)) > 0.6) continue;
        if (e.car.speed < 18) continue;
        const strength = clamp01(1 - d / 620) * clamp01((e.car.speed - 14) / 26);
        if (strength > best) best = strength;
      }
      e.slipstream = best;
      e.car.slipstream = best;
    }
  }

  get pitsAvailable() { return this.config.event.allowPits && this.track.pit !== null; }

  updatePit(e, dt) {
    const pit = this.track.pit;
    if (!this.pitsAvailable || !pit) return;
    const car = e.car;
    const near = dist(car.x, car.y, pit.x, pit.y) < pit.radius;

    if (e.pitPhase === 'none' || e.pitPhase === 'done') {
      if (near && car.speed <= pit.speedLimit) {
        if (!e.isPlayer && e.ai) {
          if (e.ai.pitIntent !== 'wanted') return;
          const wet = this.world.env.averageWetness;
          e.pitRequest = {
            refuel: car.condition.fuel < car.physics.fuelCapacity * 0.6,
            tyres: car.condition.tyres < 0.72 ? e.ai.chooseTyre(wet, this.config.category) : null,
            repair: car.condition.body < 0.7,
          };
          e.ai.beginPit();
        } else {
          const r = e.pitRequest;
          if (!r.refuel && !r.tyres && !r.repair) return;
        }
        e.pitPhase = 'serving';
        e.pitTimer = this.pitDuration(e);
        e.pitStops++;
        this.events.push({ kind: 'pitEnter', entrantId: e.id });
      }
    } else if (e.pitPhase === 'serving') {
      e.pitTimer -= dt;
      if (e.pitTimer <= 0) {
        this.applyPitWork(e);
        e.pitPhase = 'done';
        e.pitRequest = { refuel: false, tyres: null, repair: false };
        e.ai?.finishPit();
        this.events.push({ kind: 'pitDone', entrantId: e.id });
      }
    }

    if (!e.isPlayer && e.ai) {
      e.ai.updatePitStrategy(e.lap, this.targetLaps(), this.pitsAvailable,
        car.condition.fuel / Math.max(1, car.physics.fuelCapacity), car.condition.tyres);
    }
  }

  pitDuration(e) {
    const r = e.pitRequest;
    let s = 2.4;
    if (r.refuel) s += 1.2 + (e.car.physics.fuelCapacity - e.car.condition.fuel) * 0.11;
    if (r.tyres) s += TYRE_CHANGE_SECONDS;
    if (r.repair) s += 4 + (1 - e.car.condition.body) * 12;
    return s;
  }

  applyPitWork(e) {
    const r = e.pitRequest;
    const car = e.car;
    if (r.refuel) car.condition.fuel = car.physics.fuelCapacity;
    if (r.tyres) { car.compound = r.tyres; car.condition.tyres = 1; }
    if (r.repair) {
      car.condition.body = Math.min(1, car.condition.body + 0.5);
      car.damage = { front: 0, rear: 0, left: 0, right: 0, glass: car.damage.glass };
      car.syncBlemish();
      car.physics = car.damagedPhysics();
    }
  }

  standings() {
    return [...this.entrants].sort((a, b) => a.position - b.position);
  }

  /** Medal for the player, from the event's own criteria. */
  evaluateMedal() {
    const p = this.player;
    if (!p) return 'none';
    return medalFor(this.config, this.track, {
      position: p.position,
      time: p.totalTime,
      topSpeedKmh: p.topSpeed * 3.6,
      driftMetres: p.driftDistance,
      finished: p.finished && !p.dnf,
    });
  }
}

function passedWrapped(prev, now, target, n) {
  // The frame a car wraps past the start line needs care: "now >= target" is
  // not enough when the index has just gone from n-1 back to 0.
  if (now >= prev) return prev < target && now >= target;
  return prev < target || now >= target;
}

export function medalFor(config, track, r) {
  if (!r.finished) return 'none';
  const c = config.event.medals;
  const tiers = ['bronze', 'silver', 'gold', 'platinum'];
  let earned = 'none';
  if (c.kind === 'position') {
    for (let i = 0; i < 4; i++) if (r.position <= c.targets[i]) earned = tiers[i];
  } else if (c.kind === 'speed') {
    for (let i = 0; i < 4; i++) if (r.topSpeedKmh >= c.targets[i]) earned = tiers[i];
  } else if (c.kind === 'time') {
    const par = parEventTime(track, config.parIndex ?? 400, config.laps);
    for (let i = 0; i < 4; i++) if (r.time <= par * c.factors[i]) earned = tiers[i];
  }
  return earned;
}

/** What the brief should say each medal needs. */
export function medalRequirement(config, track, tierIndex, t) {
  const c = config.event.medals;
  if (c.kind === 'position') return t('medal.needPos', { n: c.targets[tierIndex] });
  if (c.kind === 'speed') return t('medal.needSpeed', { v: c.targets[tierIndex] });
  const par = parEventTime(track, config.parIndex ?? 400, config.laps);
  return t('medal.needTime', { time: lapTime(par * c.factors[tierIndex]) });
}

export { blankInput };
