// The C++ encoder must produce the bytes the web app's decoder expects (test/sensorbox.test.js).
#include <cstdio>
#include <cstring>
#include "../sensor_logger/packet.h"
int main() {
  sensorpkt::Reading r; r.tMs = 123456; r.sig1mV = 1234; r.refmV = 4980; r.gndmV = -7; r.sig2mV = -100;
  uint8_t p[sensorpkt::SIZE]; sensorpkt::encode(r, p);
  char hex[2 * sensorpkt::SIZE + 1];
  for (int i = 0; i < sensorpkt::SIZE; i++) sprintf(hex + 2 * i, "%02x", p[i]);
  bool ok = strcmp(hex, "40e20100d2047413f9ff9cff") == 0;
  printf("packet %s %s\n", hex, ok ? "matches app decoder" : "MISMATCH");
  return ok ? 0 : 1;
}
