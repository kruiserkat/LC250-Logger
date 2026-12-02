// Checks the C++ rules give the same answers as app/piggyback-core.js.
#include <cstdio>
#include <cmath>
#include "../piggyback_bench/piggyback_logic.h"
int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "r");
  pb::Config c; pb::Sensor s; pb::State st;
  double vIn, baro, iat, cool, knock, ok, fresh, dt, eV, eOff, eAuth; int eFault, n = 0, bad = 0;
  while (fscanf(f, "%lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %lf %d", &vIn, &baro, &iat, &cool, &knock, &ok, &fresh, &dt, &eV, &eOff, &eAuth, &eFault) == 12) {
    pb::Live l; l.iatF = iat; l.coolantF = cool; l.timingDropDeg = knock; l.sensorOk = ok > 0.5; l.dataFresh = fresh > 0.5;
    pb::Result r = pb::step(vIn, baro, l, dt, st, c, s);
    n++;
    if (fabs(r.vOut - eV) > 1e-3 || fabs(r.offsetPsi - eOff) > 1e-3 || fabs(r.authority - eAuth) > 1e-3 || (int)r.fault != eFault) {
      if (bad++ < 5) printf("mismatch #%d: got %.4f %.4f %.4f %d expected %.4f %.4f %.4f %d\n", n, r.vOut, r.offsetPsi, r.authority, r.fault, eV, eOff, eAuth, eFault);
    }
  }
  printf("%d steps compared, %d mismatches\n", n, bad);
  return bad ? 1 : 0;
}
