// Runs the JS rules over a pseudo-random sequence and writes inputs + expected outputs.
import { step, newState } from '../../app/piggyback-core.js';
let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const st = newState(); const out = [];
const faults = { null: 0, 'sensor reading out of range': 1, 'live engine data stale': 2, 'intake air too hot': 3, 'coolant too hot': 4, 'timing pulled (possible knock)': 5 };
for (let i = 0; i < 5000; i++) {
  const vIn = 0.1 + rnd() * 4.85, baro = 95 + rnd() * 8, dt = 0.001 + rnd() * 0.1;
  const live = { iatF: 60 + rnd() * 90, coolantF: 180 + rnd() * 55, timingDropDeg: rnd() < 0.9 ? 0 : rnd() * 8, sensorOk: rnd() > 0.02, dataFresh: rnd() > 0.02 };
  const r = step(vIn, baro, live, dt, st);
  out.push([vIn, baro, live.iatF, live.coolantF, live.timingDropDeg, +live.sensorOk, +live.dataFresh, dt, r.vOut, r.offsetPsi, r.authority, faults[r.fault]].join(' '));
}
process.stdout.write(out.join('\n') + '\n');
