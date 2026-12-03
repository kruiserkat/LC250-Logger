// Bluetooth packet shared by the sensor logger and the web app (app/sensorbox.js).
// 12 bytes, little-endian:
//   0..3  uint32 t_ms     board uptime
//   4..5  int16  sig1_mV  sensor 1 signal minus sensor ground
//   6..7  int16  ref_mV   5 V reference minus sensor ground
//   8..9  int16  gnd_mV   sensor ground relative to Arduino ground
//  10..11 int16  sig2_mV  sensor 2 signal minus sensor ground
#pragma once
#include <stdint.h>

namespace sensorpkt {

const char *const SERVICE_UUID = "6c323530-0001-4b8e-9a51-7c2e1f0a9b01";
const char *const DATA_UUID = "6c323530-0002-4b8e-9a51-7c2e1f0a9b01";
const int SIZE = 12;

struct Reading {
  uint32_t tMs = 0;
  int16_t sig1mV = 0, refmV = 0, gndmV = 0, sig2mV = 0;
};

inline void put16(uint8_t *p, int16_t v) {
  uint16_t u = (uint16_t)v;
  p[0] = u & 0xff;
  p[1] = u >> 8;
}

inline void encode(const Reading &r, uint8_t *p) {
  p[0] = r.tMs & 0xff;
  p[1] = (r.tMs >> 8) & 0xff;
  p[2] = (r.tMs >> 16) & 0xff;
  p[3] = (r.tMs >> 24) & 0xff;
  put16(p + 4, r.sig1mV);
  put16(p + 6, r.refmV);
  put16(p + 8, r.gndmV);
  put16(p + 10, r.sig2mV);
}

}  // namespace sensorpkt
