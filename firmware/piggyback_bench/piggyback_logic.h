// Piggyback control rules. Line-for-line port of app/piggyback-core.js so the
// simulator and the hardware behave the same. No Arduino calls in here: this file
// also compiles on a PC for testing (firmware/test).
#pragma once
#include <math.h>

namespace pb {

// Sensor transfer function. PLACEHOLDER values for a typical 3-bar sensor;
// must be replaced with values measured on the LC250 sensor (stage 2).
struct Sensor {
  float vMin = 0.5f, vMax = 4.5f, kPaMin = 20.0f, kPaMax = 300.0f;
};

const float KPA_PER_PSI = 6.89476f;

struct Config {
  float startPsi = 5.0f;       // below this: pass through untouched
  float gain = 0.2f;           // share of boost above startPsi hidden from the ECU
  float maxOffsetPsi = 2.0f;   // hard cap on hidden boost
  float iatMaxF = 140.0f;
  float coolantMaxF = 230.0f;
  float timingDropDeg = 4.0f;
  float recoverPerSec = 0.1f;  // authority regained per second after a fault
};

struct Live {
  float iatF = 0, coolantF = 0, timingDropDeg = 0;
  bool sensorOk = true;
  bool dataFresh = true;  // false when temperatures/timing haven't been updated recently
};

enum Fault { NONE = 0, SENSOR_RANGE, STALE, IAT_HOT, COOLANT_HOT, KNOCK };

inline const char *faultName(Fault f) {
  switch (f) {
    case SENSOR_RANGE: return "sensor reading out of range";
    case STALE: return "live engine data stale";
    case IAT_HOT: return "intake air too hot";
    case COOLANT_HOT: return "coolant too hot";
    case KNOCK: return "timing pulled (possible knock)";
    default: return "none";
  }
}

struct State {
  float authority = 1.0f;
  Fault fault = NONE;
};

struct Result {
  float vOut, offsetPsi, boostPsi, authority;
  Fault fault;
};

inline float voltsToKpa(float v, const Sensor &s) {
  return s.kPaMin + (v - s.vMin) * (s.kPaMax - s.kPaMin) / (s.vMax - s.vMin);
}

inline float kpaToVolts(float kpa, const Sensor &s) {
  return s.vMin + (kpa - s.kPaMin) * (s.vMax - s.vMin) / (s.kPaMax - s.kPaMin);
}

inline Result step(float vIn, float baroKpa, const Live &live, float dt, State &st,
                   const Config &c, const Sensor &s) {
  // 1. Safety checks: any fault drops authority to zero at once.
  Fault f = NONE;
  if (!live.sensorOk || vIn < 0.2f || vIn > 4.8f) f = SENSOR_RANGE;
  else if (!live.dataFresh) f = STALE;
  else if (live.iatF > c.iatMaxF) f = IAT_HOT;
  else if (live.coolantF > c.coolantMaxF) f = COOLANT_HOT;
  else if (live.timingDropDeg >= c.timingDropDeg) f = KNOCK;

  if (f != NONE) st.authority = 0.0f;
  else st.authority = fminf(1.0f, st.authority + c.recoverPerSec * dt);
  st.fault = f;

  // 2. How much boost to hide.
  float kpa = voltsToKpa(vIn, s);
  float boostPsi = (kpa - baroKpa) / KPA_PER_PSI;
  float offsetPsi = 0.0f;
  if (boostPsi > c.startPsi) {
    offsetPsi = fminf(c.maxOffsetPsi, (boostPsi - c.startPsi) * c.gain) * st.authority;
  }

  // 3. Output: never above the real signal, never below the sensor's minimum.
  float vOut = fmaxf(s.vMin, fminf(vIn, kpaToVolts(kpa - offsetPsi * KPA_PER_PSI, s)));
  return {vOut, offsetPsi, boostPsi, st.authority, f};
}

}  // namespace pb
