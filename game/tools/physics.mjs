// Headless physics checks: does the simulation agree with the data sheet?
import { Car, blankInput, freshCondition, freshDamage, brakeBand } from '../src/sim/vehicle.js';
import { VEHICLES, estimateTopSpeed, estimateZeroTo100, requireVehicle } from '../src/data/vehicles.js';
import { applyUpgrades } from '../src/data/parts.js';

const ENV = { surface: 'asphalt', wetness: 0, weatherGrip: 1, gradient: 0, crosswind: 0, onRoad: true, bumpiness: 0.06 };
const DT = 1 / 120;

function make(id, levels = {}, compound = 'sport') {
  const def = requireVehicle(id);
  const p = applyUpgrades(def.physics, levels);
  return new Car(1, def, p, { paint: 'primer' }, {}, compound, freshCondition(p.fuelCapacity), freshDamage(), id);
}

function run(car, seconds, fn, env = ENV) {
  const input = blankInput();
  input.autoGearbox = true;
  for (let t = 0; t < seconds; t += DT) {
    fn(input, t, car);
    car.step(DT, input, env);
  }
}

console.log('car         0-100  0-200   topKmh  60-0m  100-0m  gears used     fuel/lap');
for (const v of VEHICLES) {
  const car = make(v.id);
  car.placeAt(0, 0, 0);
  // Acceleration
  let t100 = 0, t200 = 0;
  const gearsSeen = new Set();
  run(car, 40, (i, t, c) => {
    i.throttle = 1; i.brake = 0;
    gearsSeen.add(c.gear);
    if (!t100 && c.speedKmh >= 100) t100 = t;
    if (!t200 && c.speedKmh >= 200) t200 = t;
  });
  const top = car.speedKmh;

  // Braking from 60 and from 100.
  // Braking distance: stop measuring the moment the car is stationary,
  // because holding the pedal after that puts it into reverse.
  const brakeFrom = (kmh) => {
    const c = make(v.id);
    c.placeAt(0, 0, 0);
    run(c, 30, (i, t, cc) => { i.throttle = cc.speedKmh < kmh ? 1 : 0; i.brake = 0; });
    const x0 = c.x;
    const input = blankInput();
    input.autoGearbox = true;
    input.brake = 1;
    for (let t = 0; t < 12 && c.speedKmh > 1; t += DT) c.step(DT, input, ENV);
    return (c.x - x0) / 10;
  };

  const fuelCar = make(v.id);
  fuelCar.placeAt(0, 0, 0);
  const f0 = fuelCar.condition.fuel;
  run(fuelCar, 90, (i) => { i.throttle = 0.8; });
  const fuelPer90 = f0 - fuelCar.condition.fuel;

  console.log(
    v.id.padEnd(11),
    (t100 || 99).toFixed(1).padStart(5),
    (t200 || 0).toFixed(1).padStart(6),
    top.toFixed(0).padStart(7),
    brakeFrom(60).toFixed(0).padStart(6),
    brakeFrom(100).toFixed(0).padStart(7),
    `${[...gearsSeen].sort((a, b) => a - b).join('')}`.padEnd(9),
    `  ${fuelPer90.toFixed(1)}L/90s`,
  );
}

console.log('\nDRIVETRAIN CHARACTER (steady 40 m radius at 80 km/h, then power on)');
for (const id of ['spool_r', 'kaze', 'marrow_4', 'halide']) {
  const car = make(id);
  car.placeAt(0, 0, 0);
  // Get to a sane corner speed first, then hold the lock a 40 m radius needs.
  run(car, 10, (i, t, c) => { i.throttle = c.speedKmh < 80 ? 0.7 : 0; });
  let maxFront = 0, maxRear = 0, minSpeed = 999;
  run(car, 5, (i, t, c) => {
    i.throttle = 0.75;
    i.steer = 0.42;
    if (t > 1.5) {
      maxFront = Math.max(maxFront, Math.abs(c.slipFront));
      maxRear = Math.max(maxRear, Math.abs(c.slipRear));
      minSpeed = Math.min(minSpeed, c.speedKmh);
    }
  });
  const def = requireVehicle(id);
  const balance = maxFront > maxRear * 1.15 ? 'understeer' : maxRear > maxFront * 1.15 ? 'oversteer' : 'neutral';
  console.log(`  ${id.padEnd(10)} ${def.physics.drivetrain.toUpperCase()}  front ${(maxFront * 57.3).toFixed(1).padStart(5)}deg  rear ${(maxRear * 57.3).toFixed(1).padStart(5)}deg  -> ${balance.padEnd(10)} wheelspin ${car.wheelSpin.toFixed(2)}`);
}

console.log('\nPOWER ON OUT OF A SLOW CORNER (40 km/h, full throttle, full lock)');
for (const id of ['spool_r', 'kaze', 'quay_rs', 'marrow_4']) {
  const car = make(id);
  car.placeAt(0, 0, 0);
  run(car, 8, (i, t, c) => { i.throttle = c.speedKmh < 40 ? 0.5 : 0; });
  let peakFront = 0, peakRear = 0, peakSpin = 0;
  run(car, 3, (i, t, c) => {
    i.throttle = 1; i.steer = 0.8;
    peakFront = Math.max(peakFront, Math.abs(c.slipFront));
    peakRear = Math.max(peakRear, Math.abs(c.slipRear));
    peakSpin = Math.max(peakSpin, c.wheelSpin);
  });
  const def = requireVehicle(id);
  const balance = peakFront > peakRear * 1.15 ? 'understeer' : peakRear > peakFront * 1.15 ? 'OVERSTEER' : 'neutral';
  console.log(`  ${id.padEnd(10)} ${def.physics.drivetrain.toUpperCase()}  front ${(peakFront * 57.3).toFixed(1).padStart(5)}deg  rear ${(peakRear * 57.3).toFixed(1).padStart(5)}deg  -> ${balance.padEnd(10)} peak wheelspin ${peakSpin.toFixed(2)}`);
}

console.log('\nLIFT-OFF AND HANDBRAKE (Kaze GT at 90 km/h in a corner, peak body slip)');
{
  const base = () => { const c = make('kaze'); c.placeAt(0, 0, 0); run(c, 10, (i, t, cc) => { i.throttle = cc.speedKmh < 90 ? 0.8 : 0.3; }); return c; };
  const peak = (c, fn) => { let m = 0; run(c, 3, (i, t, cc) => { fn(i, t); m = Math.max(m, Math.abs(cc.slipAngle)); }); return (m * 57.3).toFixed(1); };
  console.log(`  steady ${peak(base(), (i) => { i.throttle = 0.4; i.steer = 0.4; })}deg`
    + ` · lift-off ${peak(base(), (i, t) => { i.throttle = t < 1 ? 0.4 : 0; i.steer = 0.4; })}deg`
    + ` · handbrake ${peak(base(), (i, t) => { i.throttle = 0.3; i.steer = 0.4; i.handbrake = t > 1 && t < 1.6; })}deg`);
}

console.log('\nBRAKE WEAR (repeated heavy braking, Kaze GT)');
{
  const car = make('kaze');
  car.placeAt(0, 0, 0);
  let cycles = 0;
  const marks = [];
  let lastBand = brakeBand(car.brakePercent);
  for (let i = 0; i < 400 && car.brakePercent > 0; i++) {
    run(car, 4, (inp) => { inp.throttle = 1; });
    run(car, 3, (inp) => { inp.throttle = 0; inp.brake = 1; });
    cycles++;
    const band = brakeBand(car.brakePercent);
    if (band !== lastBand) { marks.push(`${band}@${car.brakePercent}% after ${cycles} stops`); lastBand = band; }
  }
  console.log(`  ${cycles} heavy stops to wear out · ` + marks.join(' · '));
  console.log(`  effectiveness now ${car.brakeEffect.toFixed(2)}`);
}

console.log('\nTYRE WEAR (hard cornering, soft vs hard compound)');
for (const compound of ['soft', 'sport', 'hard']) {
  const car = make('halide', {}, compound);
  car.placeAt(0, 0, 0);
  const marks = [];
  for (let lap = 0; lap < 8; lap++) {
    run(car, 60, (i) => { i.throttle = 0.9; i.steer = Math.sin(car.runTime * 0.5) * 0.7; });
    marks.push(`${(car.condition.tyres * 100).toFixed(0)}%`);
  }
  console.log(`  ${compound.padEnd(6)} per minute of hard cornering: ${marks.join(' ')}`);
}

console.log('\nSURFACE AND WEATHER (Kaze GT, full throttle from rest for 8s)');
for (const [label, env] of [
  ['dry asphalt', { ...ENV }],
  ['wet asphalt', { ...ENV, wetness: 1, weatherGrip: 0.86 }],
  ['gravel', { ...ENV, surface: 'gravel' }],
  ['grass', { ...ENV, surface: 'grass' }],
]) {
  const car = make('kaze');
  car.placeAt(0, 0, 0);
  run(car, 8, (i) => { i.throttle = 1; }, env);
  console.log(`  ${label.padEnd(12)} ${car.speedKmh.toFixed(0).padStart(3)} km/h  wheelspin ${car.wheelSpin.toFixed(2)}`);
}
