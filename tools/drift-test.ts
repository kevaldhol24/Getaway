/**
 * Measures how drift steering feels in numbers: `npx tsx tools/drift-test.ts`. Holds a side for 1.2 s from full
 * speed on an empty plain, then lets go. Prints the slide angle (nose vs travel), speed kept, and how fast the car
 * straightens up. Arcade "easy drift" targets: slide 20-40°, speed kept ≥ 90%, straight again within ~0.4 s.
 */
import { EMPTY_LOADOUT, newRun } from '../src/sim/state';
import { step } from '../src/sim/step';
import { CAR, STEP } from '../src/sim/Tuning';

const run = newRun(1, EMPTY_LOADOUT, { obstacles: false, drift: process.env.DRIFT !== '0' });
const car = run.car;
const slip = () => Math.abs(Math.atan2(Math.sin(Math.atan2(car.vz, car.vx) - car.heading), Math.cos(Math.atan2(car.vz, car.vx) - car.heading))) * 180 / Math.PI;
const speed = () => Math.hypot(car.vx, car.vz);
for (let t = 0; t < 2; t += STEP) step(run);
const top = speed();
let maxSlip = 0;
let minSpeed = top;
let turned = car.heading;
run.steer = 1;
for (let t = 0; t < 1.2; t += STEP) {
  step(run);
  maxSlip = Math.max(maxSlip, slip());
  minSpeed = Math.min(minSpeed, speed());
}
turned = (car.heading - turned) * 180 / Math.PI;
run.steer = 0;
let straight = 0;
for (let t = 0; t < 2; t += STEP) {
  step(run);
  if (slip() < 5) { straight = t; break; }
}
console.log(`top ${top.toFixed(1)} m/s | turned ${turned.toFixed(0)}° in 1.2 s | max slide ${maxSlip.toFixed(0)}° | speed kept ${(100 * minSpeed / top).toFixed(0)}% | straight again in ${straight.toFixed(2)} s (car turn ${CAR.turn})`);
