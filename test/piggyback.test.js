import test from 'node:test';
import assert from 'node:assert/strict';
import { step, newState, kpaToVolts, voltsToKpa, KPA_PER_PSI, DEFAULTS } from '../app/piggyback-core.js';

const BARO = 101.3;
const ok = { iatF: 100, coolantF: 200, timingDropDeg: 0, sensorOk: true };
const vAt = (psi) => kpaToVolts(BARO + psi * KPA_PER_PSI);

test('voltage conversion round-trips', () => {
  assert.ok(Math.abs(voltsToKpa(kpaToVolts(150)) - 150) < 1e-9);
});

test('passes signal through below start threshold', () => {
  const r = step(vAt(3), BARO, ok, 0.05, newState());
  assert.equal(r.offsetPsi, 0);
  assert.equal(r.vOut, vAt(3));
});

test('hides a share of boost above threshold, capped', () => {
  const r = step(vAt(10), BARO, ok, 0.05, newState());
  assert.ok(Math.abs(r.offsetPsi - 1) < 1e-9); // (10-5)*0.2
  assert.ok(r.vOut < vAt(10));
  const big = step(vAt(30), BARO, ok, 0.05, newState());
  assert.equal(big.offsetPsi, DEFAULTS.maxOffsetPsi);
});

test('any fault drops to pass-through, then recovers slowly', () => {
  const s = newState();
  const r = step(vAt(12), BARO, { ...ok, timingDropDeg: 5 }, 0.05, s);
  assert.equal(r.offsetPsi, 0);
  assert.equal(r.vOut, vAt(12));
  assert.match(r.fault, /knock/);
  const after1s = Array.from({ length: 20 }).map(() => step(vAt(12), BARO, ok, 0.05, s)).pop();
  assert.ok(after1s.authority > 0.05 && after1s.authority < 0.15);
});

test('bad sensor voltage passes through untouched', () => {
  const r = step(4.9, BARO, ok, 0.05, newState());
  assert.equal(r.offsetPsi, 0);
  assert.equal(r.vOut, 4.9);
});
