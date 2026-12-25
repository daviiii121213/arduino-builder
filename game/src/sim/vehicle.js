// Vehicle physics.
//
// A bicycle model with per-axle load transfer and a saturating tyre curve.
// Everything the player can buy or wear out feeds into it: mass, power,
// gearing, grip, brakes, downforce, the surface under the wheels, how wet it
// is, how worn the tyres are and how much brake life is left. Front, rear and
// all-wheel drive are genuinely different because the drive force is applied
// at a different axle, not because of a handling fudge factor.

import { PX_PER_M, clamp, clamp01, damp, lerp, wrapAngle } from '../util.js';
import { SURFACES, TYRES, surface as surfaceDef, tyre as tyreDef, tyreGrip } from '../data/parts.js';

const GRAVITY = 9.81;

export function freshCondition(fuel) {
  return { engine: 1, gearbox: 1, suspension: 1, brakes: 1, body: 1, tyres: 1, fuel };
}
export function freshDamage() {
  return { front: 0, rear: 0, left: 0, right: 0, glass: 0 };
}
export function blankInput() {
  return { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false, shiftUp: false, shiftDown: false };
}

/**
 * Brake effectiveness in five bands.
 *
 * The bands are deliberately flat rather than a smooth curve: the player is
 * shown a percentage and told which band it is in, so the braking they feel
 * has to match the band they were told about.
 */

/**
 * The front tyre's peak, in radians of slip.
 *
 * The tyre curve is sin(1.9 * atan(1.55 * s)), fed s = slipAngle * 5.2, so it
 * peaks where 1.55 * 5.2 * slip = tan(pi / 3.8). Past that, more lock means
 * less grip: this is the number that separates a driver from someone sawing
 * at the wheel and wondering why the car will not turn.
 */
export const PEAK_SLIP = Math.atan(Math.tan(Math.PI / 3.8) / 1.55) / 5.2;

export function brakeEffectiveness(percent) {
  const p = clamp(Math.round(percent), 0, 100);
  if (p >= 76) return 1.0;
  if (p >= 51) return 0.85;
  if (p >= 26) return 0.65;
  if (p >= 1) return 0.42;
  return 0.18;
}

export function brakeBand(percent) {
  const p = clamp(Math.round(percent), 0, 100);
  if (p >= 76) return 'normal';
  if (p >= 51) return 'slight';
  if (p >= 26) return 'reduced';
  if (p >= 1) return 'severe';
  return 'failing';
}

/**
 * Normalised engine torque. Rises to a plateau at the torque peak, holds,
 * then falls away after the power peak so revving past it stops paying.
 */
function torqueCurve(rpm, p) {
  const r = clamp(rpm, p.idleRpm, p.redlineRpm);
  if (r < p.torquePeakRpm) {
    const t = (r - p.idleRpm) / Math.max(1, p.torquePeakRpm - p.idleRpm);
    return 0.42 + 0.58 * Math.sin(t * Math.PI * 0.5);
  }
  if (r < p.powerPeakRpm) return 1;
  const t = (r - p.powerPeakRpm) / Math.max(1, p.redlineRpm - p.powerPeakRpm);
  return 1 - 0.34 * t * t;
}

/** Tyre force as a fraction of the friction limit, saturating with slip. */
function tyreCurve(slip) {
  return Math.sin(1.9 * Math.atan(1.55 * slip));
}

export class Car {
  constructor(id, def, physics, appearance, blemish, compound, condition, damage, label) {
    this.id = id;
    this.def = def;
    this.base = physics;
    this.physics = physics;
    this.appearance = appearance;
    this.blemish = blemish;
    this.compound = compound;
    this.condition = condition;
    this.damage = damage;
    this.label = label ?? '';
    this.isPlayer = false;

    this.x = 0; this.y = 0; this.heading = 0;
    this.vLong = 0; this.vLat = 0; this.yawRate = 0;
    this.steerAngle = 0;

    this.rpm = physics.idleRpm;
    this.gear = 1;
    this.clutch = 1;
    this.shiftTimer = 0;
    this.shiftCut = 0;
    this.boost = 0;
    this.nitroRemaining = physics.nitroCapacity;
    this.nitroActive = false;

    this.brakePercent = clamp(Math.round(condition.brakes * 100), 0, 100);
    this.brakeWearAccum = 0;
    this.brakeWearUsed = 0;
    this.brakeEffect = 1;
    this.brakeLight = 0;

    this.tyreWearAccum = 0;
    this.reverseHold = 0;
    this.tyreWarmth = 0;
    this.fuelUsed = 0;
    this.engineWear = 0;
    this.gearboxWear = 0;
    this.suspensionWear = 0;

    this.surface = 'asphalt';
    this.onRoad = true;
    this.wetness = 0;
    this.slipFront = 0;
    this.slipRear = 0;
    this.loadFront = 0.5;
    this.loadRear = 0.5;
    this.lateralG = 0;
    this.longG = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.bounce = 0;
    this.distance = 0;
    this.runTime = 0;
    this.slipstream = 0;
    this.driftDistance = 0;
    this.topSpeed = 0;
    this.events = [];
    this.input = blankInput();
    this.wheelSpin = 0;
    this.lastGood = { x: 0, y: 0, heading: 0 };
  }

  get speed() { return Math.hypot(this.vLong, this.vLat); }
  get speedKmh() { return this.speed * 3.6; }
  get gearCount() { return this.physics.gearRatios.length; }
  get shifting() { return this.shiftTimer > 0; }
  get slipAngle() {
    if (Math.abs(this.vLong) < 0.6) return 0;
    return Math.atan2(this.vLat, Math.abs(this.vLong));
  }
  get drifting() { return Math.abs(this.slipAngle) > 0.22 && this.speed > 7; }
  get rpmFraction() {
    const p = this.physics;
    return clamp01((this.rpm - p.idleRpm) / Math.max(1, p.redlineRpm - p.idleRpm));
  }
  get fuelFraction() {
    return clamp01(this.condition.fuel / Math.max(1, this.physics.fuelCapacity));
  }

  placeAt(x, y, heading) {
    this.x = x; this.y = y; this.heading = heading;
    this.vLong = 0; this.vLat = 0; this.yawRate = 0;
    this.rpm = this.physics.idleRpm;
    this.gear = 1;
    this.lastGood = { x, y, heading };
  }

  /** Puts the car back on the road after a spin or a stall. */
  /**
   * Clamps a steering request to what the front tyres can use.
   *
   * Winding on lock past the tyre's peak slip angle does not tighten the
   * line, it washes the front out and the car goes straight on. Both the
   * AI and the player's driving assist steer through this.
   */
  usefulSteer(request) {
    const p = this.physics;
    const speed = this.speed;
    if (speed < 4) return clamp(request, -1, 1);
    const speedFactor = lerp(1, 0.34, clamp01(speed / 62));
    const span = p.maxSteer * speedFactor;
    if (span < 1e-4) return clamp(request, -1, 1);
    const leverFront = p.rearBias * p.wheelbase;
    const u = Math.max(0.6, Math.abs(this.vLong));
    // The wheel angle at which the front tyres are running straight.
    const neutral = Math.atan2(this.vLat + this.yawRate * leverFront, u);
    const lo = (neutral - PEAK_SLIP) / span;
    const hi = (neutral + PEAK_SLIP) / span;
    return clamp(clamp(request, -1, 1), Math.min(lo, -0.08), Math.max(hi, 0.08));
  }

  recoverTo(x, y, heading) {
    this.x = x; this.y = y; this.heading = heading;
    this.vLat = 0;
    this.vLong = Math.min(Math.max(this.vLong, 0), 14);
    this.yawRate = 0;
    this.steerAngle = 0;
  }

  /** Non-finite state would poison the spatial lookups, so it never escapes. */
  sanitize() {
    const bad = !Number.isFinite(this.x) || !Number.isFinite(this.y) || !Number.isFinite(this.heading)
      || !Number.isFinite(this.vLong) || !Number.isFinite(this.vLat) || !Number.isFinite(this.yawRate);
    if (!bad) {
      this.lastGood.x = this.x; this.lastGood.y = this.y; this.lastGood.heading = this.heading;
      return false;
    }
    this.x = this.lastGood.x; this.y = this.lastGood.y; this.heading = this.lastGood.heading;
    this.vLong = 0; this.vLat = 0; this.yawRate = 0; this.steerAngle = 0;
    this.rpm = this.physics.idleRpm;
    return true;
  }

  requestShift(dir) {
    const p = this.physics;
    const next = clamp(this.gear + dir, 1, p.gearRatios.length);
    if (next === this.gear || this.shiftTimer > 0) return;
    const oldRatio = p.gearRatios[this.gear - 1];
    const newRatio = p.gearRatios[next - 1];
    this.gear = next;
    this.shiftTimer = p.shiftTime;
    // The revs drop (or rise) to match the new ratio, and drive is cut for
    // the length of the change. That dip is the whole feel of a gearshift.
    this.rpm = clamp(this.rpm * (newRatio / oldRatio), p.idleRpm, p.redlineRpm);
    this.shiftCut = 1;
    this.events.push({ kind: 'shift', up: dir > 0 });
  }

  /**
   * Automatic gearbox. Shift points come from the car's own derived speeds,
   * nudged by how hard the driver is accelerating, with a guard so a gear
   * that cannot reach its shift speed still changes up on the limiter.
   */
  autoShift(throttle, brake) {
    if (this.shiftTimer > 0) return;
    const p = this.physics;
    const gears = p.gearRatios.length;
    const kmh = Math.abs(this.vLong) * 3.6;
    // Hard acceleration holds each gear longer; cruising changes up early.
    const load = lerp(0.9, 1.06, clamp01(throttle));
    if (this.gear < gears) {
      const up = (p.shiftUpSpeeds[this.gear - 1] ?? Infinity) * load;
      const onLimiter = this.rpm >= p.redlineRpm * 0.985;
      if ((kmh >= up || onLimiter) && this.vLong > 1 && brake < 0.4) { this.requestShift(1); return; }
    }
    if (this.gear > 1) {
      const down = (p.shiftUpSpeeds[this.gear - 2] ?? 0) * 0.62;
      // Never drop into a gear that would bounce off the limiter.
      const ratio = p.gearRatios[this.gear - 2] * p.finalDrive;
      const wouldRev = (Math.abs(this.vLong) / p.wheelRadius) * ratio * 60 / (Math.PI * 2);
      if (kmh < down && wouldRev < p.redlineRpm * 0.96) this.requestShift(-1);
    }
  }

  /**
   * One physics step. `env` carries everything outside the car: the surface,
   * how wet it is, the gradient, crosswind and any slipstream.
   */
  step(dt, input, env) {
    const p = this.physics;
    this.input = input;
    this.events.length = 0;

    let throttle = clamp01(input.throttle);
    let brake = clamp01(input.brake);
    const handbrake = !!input.handbrake;
    const speed = this.speed;

    // ---- steering ---------------------------------------------------------
    // Less lock at speed, which is what stops a twitchy car at 200 km/h.
    const speedFactor = lerp(1, 0.34, clamp01(speed / 62));
    const targetSteer = clamp(input.steer, -1, 1) * p.maxSteer * speedFactor;
    this.steerAngle = damp(this.steerAngle, targetSteer, p.steerSpeed * (1 + clamp01(speed / 80)), dt);

    // ---- transmission -----------------------------------------------------
    if (this.shiftTimer > 0) {
      this.shiftTimer = Math.max(0, this.shiftTimer - dt);
      this.clutch = this.shiftTimer > p.shiftTime * 0.5 ? 0.1 : 0.7;
    } else {
      this.clutch = damp(this.clutch, 1, 9, dt);
    }
    this.shiftCut = Math.max(0, this.shiftCut - dt / Math.max(0.04, p.shiftTime));
    if (input.autoGearbox !== false) this.autoShift(throttle, brake);
    else {
      if (input.shiftUp) this.requestShift(1);
      if (input.shiftDown) this.requestShift(-1);
    }

    // ---- engine -----------------------------------------------------------
    const ratio = p.gearRatios[this.gear - 1] * p.finalDrive;
    const wheelRadS = Math.abs(this.vLong) / p.wheelRadius;
    const geared = (wheelRadS * ratio * 60) / (Math.PI * 2);
    // At a standstill the engine idles against the clutch rather than stalling.
    const target = Math.max(p.idleRpm, geared);
    this.rpm = damp(this.rpm, clamp(target, p.idleRpm, p.redlineRpm), speed < 2 ? 4 : 14, dt);
    const limiter = this.rpm >= p.redlineRpm * 0.995 ? 0.35 : 1;

    // Turbo spools with throttle and decays; lag is what makes a big turbo
    // hard work out of a slow corner.
    if (p.turbo > 0) {
      const want = throttle * clamp01(this.rpm / (p.powerPeakRpm * 0.7));
      this.boost = damp(this.boost, want, 1 / Math.max(0.1, p.turboLag), dt);
      if (throttle < 0.1 && this.boost > 0.4) this.events.push({ kind: 'blowoff', value: this.boost });
    } else this.boost = 0;

    // ---- nitrous ----------------------------------------------------------
    const wantsNitro = !!input.nitro && this.nitroRemaining > 0 && speed > 3;
    if (wantsNitro && !this.nitroActive) this.events.push({ kind: 'nitroStart' });
    this.nitroActive = wantsNitro;
    if (this.nitroActive) {
      this.nitroRemaining = Math.max(0, this.nitroRemaining - dt);
      if (this.nitroRemaining <= 0) this.events.push({ kind: 'nitroEnd' });
    }

    const engineHealth = lerp(0.72, 1, clamp01(this.condition.engine));
    const power = p.powerKw * 1000 * engineHealth
      * (1 + this.boost * p.turbo * 0.55)
      * (1 + (this.nitroActive ? p.nitroBoost : 0));
    const torque = p.torqueNm * torqueCurve(this.rpm, p) * engineHealth
      * (1 + this.boost * p.turbo * 0.5)
      * (1 + (this.nitroActive ? p.nitroBoost : 0));

    let driveForce = (torque * ratio / p.wheelRadius) * throttle * this.clutch * limiter;
    // Cap by available power, so a tall gear does not make infinite thrust.
    if (speed > 2) driveForce = Math.min(driveForce, (power * throttle) / Math.max(2, speed));
    driveForce *= 1 - this.shiftCut * 0.8;

    // Engine braking. Off the throttle a geared engine drags on the driven
    // wheels: it slows the car, shifts load onto the nose and lets the rear
    // step out. Without it, lifting mid-corner changes nothing.
    if (throttle < 0.08 && this.vLong > 1.5 && this.clutch > 0.5) {
      const dragTorque = p.torqueNm * 0.14 * (0.3 + this.rpmFraction * 0.7);
      driveForce -= (dragTorque * ratio / p.wheelRadius) * this.clutch;
    }

    // Reverse: the brake backs the car up, but only once the car has been
    // stopped with the pedal down for a moment. Without that delay, holding
    // the brake on the grid during a countdown reverses the whole field off
    // the line the instant the lights go out.
    if (this.vLong < 0.6 && brake > 0.4 && throttle < 0.05 && !handbrake) {
      this.reverseHold = (this.reverseHold ?? 0) + dt;
    } else {
      this.reverseHold = 0;
    }
    let reversing = false;
    if (this.reverseHold > 0.55) {
      reversing = true;
      driveForce = -p.torqueNm * 1.1 * brake * ratio / p.wheelRadius * 0.4;
      brake = 0;
    }

    // ---- brakes -----------------------------------------------------------
    // Pad life is consumed only while the pedal is down, scaled by how hard
    // and how fast. Coasting never wears the brakes, which is the behaviour
    // the player was promised.
    if (brake > 0.02 && speed > 1.2) {
      const heat = brake * (0.35 + clamp01(speed / 55) * 1.25);
      this.brakeWearAccum += (p.brakeWearRate / 100) * heat * dt;
      // Life is spent in whole percentage points, because that is the unit
      // the HUD shows.
      while (this.brakeWearAccum >= 0.01 && this.brakePercent > 0) {
        this.brakeWearAccum -= 0.01;
        this.brakePercent -= 1;
        this.brakeWearUsed += 1;
        if (this.brakePercent === 75 || this.brakePercent === 50 || this.brakePercent === 25 || this.brakePercent === 0) {
          this.events.push({ kind: 'brakeBand', value: this.brakePercent });
        }
      }
    }
    this.brakeEffect = brakeEffectiveness(this.brakePercent);
    const lampWant = brake > 0.06 || handbrake ? 1 : 0;
    this.brakeLight = lampWant > this.brakeLight ? lampWant : Math.max(lampWant, this.brakeLight - dt * 5);

    // ---- grip -------------------------------------------------------------
    const surf = surfaceDef(env.surface ?? 'asphalt');
    const tyre = tyreDef(this.compound);
    this.tyreWarmth = damp(this.tyreWarmth, clamp01(speed / 24), 1 / Math.max(1, tyre.warm), dt);
    const wet = clamp01(env.wetness ?? 0);
    const compoundGrip = tyreGrip(tyre, wet, this.condition.tyres, this.tyreWarmth, surf.loose);
    const weather = env.weatherGrip ?? 1;
    const gripScale = surf.grip * compoundGrip * weather;
    const suspension = lerp(0.88, 1, clamp01(this.condition.suspension));

    // ---- load transfer ----------------------------------------------------
    const accelLong = this.longG * GRAVITY;
    const transfer = clamp((accelLong * p.cgHeight) / (GRAVITY * p.wheelbase), -0.3, 0.3);
    this.loadFront = clamp(1 - p.rearBias - transfer, 0.12, 0.88);
    this.loadRear = clamp(p.rearBias + transfer, 0.12, 0.88);

    // Downforce adds load with the square of speed.
    const downforce = p.downforce * speed * speed * 1000;
    const weight = p.mass * GRAVITY + downforce;
    // Tyre load sensitivity: a heavily loaded tyre makes less grip per unit of
    // load than a lightly loaded one. Without this a nose-heavy front-drive
    // car spins, because its lightly loaded rear axle looks weaker than it
    // really is — and understeer, the defining trait of front-wheel drive,
    // never appears at all.
    const sens = (loadFraction) => 1 - 0.5 * (loadFraction - 0.5);
    const muFront = p.gripFront * gripScale * suspension * sens(this.loadFront);
    const muRear = p.gripRear * gripScale * suspension * sens(this.loadRear);
    const capFront = muFront * weight * this.loadFront;
    const capRear = muRear * weight * this.loadRear;

    // ---- tyre slip --------------------------------------------------------
    // Lever arms from the centre of gravity to each axle. A nose-heavy car
    // has its centre of gravity close to the front axle, which gives the rear
    // axle a long arm and makes it strongly stabilising. Using half the
    // wheelbase for both — as the first version did — removes exactly that,
    // and a front-drive hatch then spins instead of understeering.
    const leverFront = p.rearBias * p.wheelbase;
    const leverRear = (1 - p.rearBias) * p.wheelbase;
    const u = Math.max(0.6, Math.abs(this.vLong));
    const slipFront = wrapAngle(Math.atan2(this.vLat + this.yawRate * leverFront, u) - this.steerAngle);
    const slipRear = Math.atan2(this.vLat - this.yawRate * leverRear, u);
    this.slipFront = slipFront;
    this.slipRear = slipRear;

    let latFront = -tyreCurve(slipFront * 5.2) * capFront;
    let latRear = -tyreCurve(slipRear * 5.2) * capRear;
    if (handbrake) {
      // Locking the rears throws away most of their lateral grip, which is
      // what makes the handbrake a cornering tool rather than a brake.
      latRear *= 0.22;
    }

    // ---- longitudinal forces ----------------------------------------------
    const driveSplit = p.drivetrain === 'awd' ? [0.42, 0.58] : p.drivetrain === 'fwd' ? [1, 0] : [0, 1];
    let longFront = driveForce * driveSplit[0];
    let longRear = driveForce * driveSplit[1];

    const brakeAccel = p.brakeForce * brake * this.brakeEffect * lerp(0.8, 1, clamp01(this.condition.brakes));
    const brakeForce = brakeAccel * p.mass * Math.sign(this.vLong || 1);
    longFront -= brakeForce * p.brakeBias;
    longRear -= brakeForce * (1 - p.brakeBias);
    if (handbrake) longRear -= p.brakeForce * 0.55 * p.mass * Math.sign(this.vLong || 1);

    // ---- friction circle ---------------------------------------------------
    // A tyre has one budget: use it sideways and there is less left for
    // driving or stopping. This is what makes power-on understeer real.
    const clampCircle = (long, lat, cap) => {
      const total = Math.hypot(long, lat);
      if (total <= cap || total <= 0) return [long, lat, 0];
      const k = cap / total;
      return [long * k, lat * k, 1 - k];
    };
    let spinFront = 0, spinRear = 0;
    [longFront, latFront, spinFront] = clampCircle(longFront, latFront, capFront);
    [longRear, latRear, spinRear] = clampCircle(longRear, latRear, capRear);
    // A spinning tyre loses far more grip sideways than the friction circle
    // alone suggests — it is skating, not gripping. This is what turns a
    // rear-drive car's wheelspin into power oversteer and leaves a
    // front-drive car merely scrabbling and pushing wide.
    if (spinFront > 0.01) latFront *= 1 - clamp01(spinFront) * 0.55;
    if (spinRear > 0.01) latRear *= 1 - clamp01(spinRear) * 0.55;
    this.wheelSpin = Math.max(spinFront, spinRear) * clamp01(throttle);

    // Optional traction aid trims the throttle rather than faking grip.
    if (input.assist && this.wheelSpin > 0.12 && throttle > 0.2) {
      throttle *= 1 - clamp01(this.wheelSpin) * 0.55;
    }

    // ---- resistance --------------------------------------------------------
    const slip = this.slipstream ?? 0;
    const drag = 0.5 * 1.225 * p.dragArea * (1 - slip * 0.3) * speed * speed * Math.sign(this.vLong || 1);
    const roll = surf.roll * p.mass * GRAVITY * Math.sign(this.vLong || 1) * clamp01(speed / 1.5);
    const gradient = (env.gradient ?? 0) * p.mass * GRAVITY;

    const totalLong = longFront + longRear - drag - roll - gradient;
    const totalLat = latFront + latRear + (env.crosswind ?? 0) * p.mass * 0.4;

    // ---- integrate ---------------------------------------------------------
    const accLong = totalLong / p.mass + this.vLat * this.yawRate;
    const accLat = totalLat / p.mass - this.vLong * this.yawRate;
    this.vLong += accLong * dt;
    this.vLat += accLat * dt;

    // Yaw from the difference between the axles' lateral moments.
    const inertia = Math.max(100, p.mass * leverFront * leverRear);
    const yawMoment = latFront * Math.cos(this.steerAngle) * leverFront - latRear * leverRear;
    this.yawRate += (yawMoment / inertia) * dt;
    // Yaw damping, stronger at low speed so a parked car cannot spin, and
    // scaled by how much grip the rear axle actually has.
    const rearAuthority = capRear / Math.max(1, p.mass * GRAVITY * 0.5);
    this.yawRate *= Math.exp(-dt * lerp(6.2, 2.2, clamp01(speed / 34)) * clamp(rearAuthority, 0.6, 1.6));

    if (Math.abs(this.vLong) < 0.04 && throttle < 0.02 && !reversing) this.vLong = 0;
    this.vLat *= Math.exp(-dt * 0.7);

    this.heading = wrapAngle(this.heading + this.yawRate * dt);
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    const worldVx = this.vLong * cos - this.vLat * sin;
    const worldVy = this.vLong * sin + this.vLat * cos;
    this.x += worldVx * dt * PX_PER_M;
    this.y += worldVy * dt * PX_PER_M;

    // ---- readouts used by the camera, the HUD and the effects --------------
    this.longG = accLong / GRAVITY;
    this.lateralG = accLat / GRAVITY;
    const bumps = (env.bumpiness ?? surf.bump) * clamp01(speed / 30);
    this.bounce = damp(this.bounce, Math.sin(this.runTime * 34) * bumps * 0.9, 12, dt);
    this.bodyRoll = damp(this.bodyRoll, clamp(-this.lateralG * 0.4, -1, 1), 7, dt);
    this.bodyPitch = damp(this.bodyPitch, clamp(this.longG * 0.4, -1, 1), 7, dt);

    const travelled = Math.hypot(worldVx, worldVy) * dt;
    this.distance += travelled;
    this.runTime += dt;
    if (this.drifting) this.driftDistance += travelled;
    if (speed > this.topSpeed) this.topSpeed = speed;

    // ---- consumables -------------------------------------------------------
    const load = clamp01(throttle * 0.8 + this.rpmFraction * 0.4);
    // Burn is litres per second at full load; a tank lasts a long sprint and
    // runs an endurance race dry, which is what makes a pit stop a decision.
    const burn = p.fuelBurn * 5 * (0.12 + load) * (this.nitroActive ? 1.8 : 1) * dt;
    this.condition.fuel = Math.max(0, this.condition.fuel - burn);
    this.fuelUsed += burn;
    if (this.condition.fuel <= 0) {
      // Out of fuel: the engine stops making power but the car still rolls.
      driveForce = 0;
      throttle = 0;
    }

    // Tyres wear with how hard they are working, not with distance alone —
    // but a stationary car wears nothing at all, however hard it is pushing
    // against whatever it is stuck on.
    const work = clamp01(Math.hypot(this.lateralG, this.longG) / 1.4);
    const rolling = clamp01((this.speed - 0.6) / 3);
    const wearRate = tyre.wear * (0.22 + work * 1.05) * (p.tyreWearScale ?? 1)
      * (1 + surf.loose * 0.8) * (env.wearScale ?? 1) * rolling;
    this.tyreWearAccum += wearRate * dt;
    this.condition.tyres = clamp01(this.condition.tyres - wearRate * dt);

    // Mechanical wear: revs hurt the engine, shifts hurt the gearbox, bumps
    // and kerbs hurt the suspension.
    const revStress = Math.max(0, this.rpmFraction - 0.75) * throttle;
    this.engineWear += revStress * dt * 0.00024 * (env.wearScale ?? 1);
    this.condition.engine = clamp01(this.condition.engine - revStress * dt * 0.00024 * (env.wearScale ?? 1));
    this.suspensionWear += bumps * dt * 0.00012 * (env.wearScale ?? 1);
    this.condition.suspension = clamp01(this.condition.suspension - bumps * dt * 0.00012 * (env.wearScale ?? 1));
    this.condition.brakes = this.brakePercent / 100;

    this.surface = env.surface ?? 'asphalt';
    this.onRoad = env.onRoad !== false;
    this.wetness = wet;
    this.sanitize();
  }

  /** Called by the collision resolver when something is hit. */
  applyImpact(nx, ny, speed, severity, glassRisk) {
    // Only a real impact does damage; brushing a kerb at walking pace does not.
    const amount = clamp01(Math.max(0, speed - 3.5) / 78) * severity;
    if (amount <= 0.0005) return 0;
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    // Which corner took it, in the car's own frame.
    const localX = nx * cos + ny * sin;
    const localY = -nx * sin + ny * cos;
    if (localX < -0.4) this.damage.front = clamp01(this.damage.front + amount);
    else if (localX > 0.4) this.damage.rear = clamp01(this.damage.rear + amount);
    if (localY < -0.4) this.damage.left = clamp01(this.damage.left + amount);
    else if (localY > 0.4) this.damage.right = clamp01(this.damage.right + amount);
    if (glassRisk > 0 && amount > 0.08) this.damage.glass = clamp01(this.damage.glass + amount * glassRisk);

    this.condition.body = clamp01(this.condition.body - amount * 0.8);
    // Heavy damage costs real performance: a bent car is slower and draggier.
    this.physics = this.damagedPhysics();
    this.syncBlemish();
    return amount;
  }

  /** Recomputes the working physics from the base and the current damage. */
  damagedPhysics() {
    const d = this.damage;
    const body = clamp01(this.condition.body);
    const p = { ...this.base, gearRatios: this.base.gearRatios.slice(), shiftUpSpeeds: this.base.shiftUpSpeeds.slice() };
    p.dragArea = this.base.dragArea * (1 + (1 - body) * 0.3);
    p.downforce = this.base.downforce * lerp(0.55, 1, body);
    p.gripFront = this.base.gripFront * lerp(0.82, 1, 1 - d.front * 0.6);
    p.gripRear = this.base.gripRear * lerp(0.82, 1, 1 - d.rear * 0.6);
    p.brakeForce = this.base.brakeForce * lerp(0.86, 1, body);
    p.powerKw = this.base.powerKw * lerp(0.8, 1, clamp01(this.condition.engine));
    return p;
  }

  /** Keeps the painted wear in step with the mechanical damage. */
  syncBlemish() {
    const d = this.damage;
    this.blemish.dentFront = d.front;
    this.blemish.dentRear = d.rear;
    this.blemish.dentLeft = d.left;
    this.blemish.dentRight = d.right;
    this.blemish.glass = d.glass;
  }

  /** Folds this session's wear back into the saved car. */
  commitWear(car) {
    car.condition.engine = clamp01(this.condition.engine);
    car.condition.gearbox = clamp01(this.condition.gearbox);
    car.condition.suspension = clamp01(this.condition.suspension);
    car.condition.brakes = this.brakePercent / 100;
    car.condition.body = clamp01(this.condition.body);
    car.condition.tyres = clamp01(this.condition.tyres);
    car.condition.fuel = Math.max(0, this.condition.fuel);
    car.brakePercent = this.brakePercent;
    car.damage = { ...this.damage };
    car.blemish.dirt = clamp01(car.blemish.dirt + this.distance / 2_600_000);
    car.blemish.dentFront = this.damage.front;
    car.blemish.dentRear = this.damage.rear;
    car.blemish.dentLeft = this.damage.left;
    car.blemish.dentRight = this.damage.right;
    car.blemish.glass = this.damage.glass;
    car.distance += this.distance;
    car.hours += this.runTime / 3600;
  }
}

export { TYRES, SURFACES };
