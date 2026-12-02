// Piggyback control logic. Kept free of browser code so the same rules can be
// unit-tested here and later ported line-for-line to the microcontroller firmware.
//
// Idea: the boost sensor sends the engine computer (ECU) a voltage that rises with
// pressure. We sit on that wire, read the real voltage, and pass on a slightly LOWER
// one when the engine is in boost. The ECU sees "less boost than it wants" and
// closes the wastegate a little more, so real boost ends up a bit higher.

// Sensor transfer function. PLACEHOLDER values for a typical 3-bar sensor:
// must be measured on the LC250's sensor before any real use.
export const SENSOR = { vMin: 0.5, vMax: 4.5, kPaMin: 20, kPaMax: 300 };

export const KPA_PER_PSI = 6.89476;

export function voltsToKpa(v, s = SENSOR) {
  return s.kPaMin + ((v - s.vMin) * (s.kPaMax - s.kPaMin)) / (s.vMax - s.vMin);
}

export function kpaToVolts(kpa, s = SENSOR) {
  return s.vMin + ((kpa - s.kPaMin) * (s.vMax - s.vMin)) / (s.kPaMax - s.kPaMin);
}

export const DEFAULTS = {
  startPsi: 5,        // below this much boost: pass the signal through untouched
  gain: 0.2,          // fraction of boost above startPsi to hide from the ECU
  maxOffsetPsi: 2,    // never hide more than this
  iatMaxF: 140,       // intake air too hot: back off
  coolantMaxF: 230,   // engine too hot: back off
  timingDropDeg: 4,   // ECU pulled this much timing (likely knock): back off
  recoverPerSec: 0.1, // how fast authority returns after a fault (0..1 per second)
};

export function newState() {
  return { authority: 1, fault: null };
}

/**
 * One control step.
 * vIn: real sensor voltage. baroKpa: barometric pressure.
 * live: { iatF, coolantF, timingDropDeg, sensorOk, dataFresh? } from the logger/firmware.
 * Returns the voltage to send to the ECU and why.
 */
export function step(vIn, baroKpa, live, dt, state, cfg = DEFAULTS) {
  // 1. Safety checks. Any fault drops authority to zero immediately.
  let fault = null;
  if (!live.sensorOk || vIn < 0.2 || vIn > 4.8) fault = 'sensor reading out of range';
  else if (live.dataFresh === false) fault = 'live engine data stale';
  else if (live.iatF > cfg.iatMaxF) fault = 'intake air too hot';
  else if (live.coolantF > cfg.coolantMaxF) fault = 'coolant too hot';
  else if (live.timingDropDeg >= cfg.timingDropDeg) fault = 'timing pulled (possible knock)';

  if (fault) state.authority = 0;
  else state.authority = Math.min(1, state.authority + cfg.recoverPerSec * dt);
  state.fault = fault;

  // 2. Work out how much boost to hide.
  const kpa = voltsToKpa(vIn);
  const boostPsi = (kpa - baroKpa) / KPA_PER_PSI;
  let offsetPsi = 0;
  if (boostPsi > cfg.startPsi) {
    offsetPsi = Math.min(cfg.maxOffsetPsi, (boostPsi - cfg.startPsi) * cfg.gain) * state.authority;
  }

  // 3. Output: never higher than the real signal, never outside the sensor range.
  const vOut = Math.max(SENSOR.vMin, Math.min(vIn, kpaToVolts(kpa - offsetPsi * KPA_PER_PSI)));
  return { vOut, offsetPsi, boostPsi, fault, authority: state.authority };
}
