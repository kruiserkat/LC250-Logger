// LC250 boost piggyback: BENCH firmware for Arduino Uno R4 WiFi.
// Not for the truck. A potentiometer stands in for the boost sensor and the
// multimeter stands in for the ECU input. See firmware/README.md for wiring.
//
// Signal path:  sensor -> A1 (ADC) ... logic ... A0 (DAC) -> relay NO -> ECU
//               sensor -> relay NC -> ECU   (relay off = factory signal, always)
//               A0 also wired to A3 so the board checks its own output.

#include <WDT.h>
#include "piggyback_logic.h"

// ---------------- Pins and hardware settings ----------------
const int PIN_SENSOR = A1;      // real sensor signal in
const int PIN_DAC = A0;         // modified signal out (Uno R4 12-bit DAC)
const int PIN_READBACK = A3;    // jumper from A0: checks the DAC actually outputs what we asked
const int PIN_ECU_REF = A2;     // ECU 5 V reference through a 2:1 divider (truck only, see USE_ECU_REF)
const int PIN_RELAY = 7;        // relay coil driver: energized = piggyback in circuit
const bool RELAY_ACTIVE_HIGH = true;  // set false for low-level-trigger relay modules

// Bench: sensor runs off the Arduino's 5 V, so all readings are already ratiometric.
// Truck: sensor runs off the ECU's 5 V; set true and wire the divider to A2.
const bool USE_ECU_REF = false;
const float ECU_REF_DIVIDER = 2.0f;

// Bench: no truck data, so the stale-data check is off. MUST be true on the truck.
const bool REQUIRE_LIVE_DATA = false;
const unsigned long LIVE_TIMEOUT_MS = 1000;

const unsigned long LOOP_US = 1000;       // 1 kHz control loop
const float READBACK_TOL_V = 0.06f;       // DAC readback error allowed
const unsigned long READBACK_FAULT_MS = 50;
const unsigned long STARTUP_DELAY_MS = 1000;

// ---------------- State ----------------
pb::Sensor sensor;
pb::Config cfg;
pb::State st;
pb::Live live;
float baroKpa = 101.3f;
float vcc = 5.00f;               // Arduino 5 V rail; set with "vcc 4.98" from a meter reading
unsigned long liveStamp = 0;
bool forceOff = false;           // "off" command: pure pass-through
bool armed = false;              // relay engaged
const char *hardFault = "starting";
unsigned long readbackBadSince = 0;
float dacTrim = 0.0f;            // slow correction from readback
bool stream = false;
unsigned long lastPrint = 0, lastLoop = 0, startMs = 0;
pb::Result last = {0, 0, 0, 0, pb::NONE};
float lastVin = 0, lastVread = 0, lastEcuRef = 5.0f;

void handleSerial();
void printStatus();

// ---------------- Helpers ----------------
float readVolts(int pin) {
  return analogRead(pin) * vcc / 16383.0f;  // 14-bit
}

void writeDacVolts(float v) {
  int code = (int)lroundf((v + dacTrim) / vcc * 4095.0f);
  if (code < 0) code = 0;
  if (code > 4095) code = 4095;
  analogWrite(PIN_DAC, code);
}

void setRelay(bool on) {
  digitalWrite(PIN_RELAY, (on == RELAY_ACTIVE_HIGH) ? HIGH : LOW);
  armed = on;
}

void trip(const char *why) {
  setRelay(false);
  if (hardFault == nullptr) {
    Serial.print("HARD FAULT, relay off: ");
    Serial.println(why);
  }
  hardFault = why;
}

// ---------------- Setup ----------------
void setup() {
  pinMode(PIN_RELAY, OUTPUT);
  setRelay(false);  // factory signal first, always
  Serial.begin(115200);
  analogReadResolution(14);
  analogWriteResolution(12);
  WDT.begin(500);   // board resets if the loop ever hangs; reset = relay off
  startMs = millis();
  Serial.println("LC250 piggyback bench firmware. Type 'help'.");
}

// Arm only when the DAC can follow the live sensor signal.
void tryArm(float vIn) {
  writeDacVolts(vIn);
  delay(5);
  float back = readVolts(PIN_READBACK);
  if (fabsf(back - vIn) > READBACK_TOL_V) {
    Serial.print("Arm refused: DAC readback ");
    Serial.print(back, 3);
    Serial.print(" V vs sensor ");
    Serial.print(vIn, 3);
    Serial.println(" V. Check A0-A3 jumper.");
    return;
  }
  hardFault = nullptr;
  readbackBadSince = 0;
  st.authority = 0;  // ramp in gently
  setRelay(true);
  Serial.println("Armed: piggyback in circuit.");
}

// ---------------- Main loop ----------------
void loop() {
  WDT.refresh();
  handleSerial();

  unsigned long now = micros();
  if (now - lastLoop < LOOP_US) return;
  float dt = (now - lastLoop) / 1e6f;
  lastLoop = now;

  // Read sensor; normalise to a 5.000 V reference so the logic sees standard volts.
  float vRaw = readVolts(PIN_SENSOR);
  float ref = vcc;
  if (USE_ECU_REF) ref = readVolts(PIN_ECU_REF) * ECU_REF_DIVIDER;
  lastEcuRef = ref;
  float vIn = vRaw * 5.0f / ref;
  lastVin = vIn;

  live.dataFresh = !REQUIRE_LIVE_DATA || (millis() - liveStamp < LIVE_TIMEOUT_MS);
  live.sensorOk = !USE_ECU_REF || (ref > 4.7f && ref < 5.3f);

  last = pb::step(vIn, baroKpa, live, dt, st, cfg, sensor);
  float target = forceOff ? vIn : last.vOut;
  float targetRaw = target * ref / 5.0f;
  writeDacVolts(targetRaw);

  // Readback check: the DAC must produce what we asked for.
  float vRead = readVolts(PIN_READBACK);
  lastVread = vRead;
  float err = targetRaw - vRead;
  dacTrim += err * 0.002f;                       // slow trim for DAC gain/offset error
  if (dacTrim > 0.1f) dacTrim = 0.1f;
  if (dacTrim < -0.1f) dacTrim = -0.1f;
  if (armed && fabsf(err) > READBACK_TOL_V) {
    if (!readbackBadSince) readbackBadSince = millis();
    if (millis() - readbackBadSince > READBACK_FAULT_MS) trip("DAC output does not match command");
  } else {
    readbackBadSince = 0;
  }

  // Sensor out of range is a hard fault: get out of the circuit entirely.
  if (armed && last.fault == pb::SENSOR_RANGE) trip("sensor reading out of range");

  // Auto-arm once after power-up; afterwards a hard fault latches until 'arm'.
  if (!armed && hardFault && strcmp(hardFault, "starting") == 0 &&
      millis() - startMs > STARTUP_DELAY_MS && !forceOff) {
    tryArm(vIn);
    if (!armed) hardFault = "arm refused at startup";
  }

  if (stream && millis() - lastPrint >= 200) {
    lastPrint = millis();
    printStatus();
  }
}

// ---------------- Serial commands ----------------
void printStatus() {
  Serial.print("vin=");   Serial.print(lastVin, 3);
  Serial.print(" vout="); Serial.print(last.vOut, 3);
  Serial.print(" dac=");  Serial.print(lastVread, 3);
  Serial.print(" boost="); Serial.print(last.boostPsi, 2);
  Serial.print(" hidden="); Serial.print(last.offsetPsi, 2);
  Serial.print(" auth=");  Serial.print(last.authority, 2);
  Serial.print(" relay="); Serial.print(armed ? "ON" : "off");
  if (USE_ECU_REF) { Serial.print(" ecuRef="); Serial.print(lastEcuRef, 3); }
  Serial.print(" fault="); Serial.print(pb::faultName(last.fault));
  if (hardFault) { Serial.print(" HARD="); Serial.print(hardFault); }
  if (forceOff) Serial.print(" [OFF]");
  Serial.println();
}

void printHelp() {
  Serial.println(
    "status | stream (toggle 5 Hz status) | arm | off | on\n"
    "vcc <V>      set Arduino 5V rail from meter reading\n"
    "baro <kPa>   barometric pressure (default 101.3)\n"
    "iat <F> | cool <F> | knock <deg>   fake engine data (also refreshes stale timer)\n"
    "start <psi> | gain <0-1> | max <psi>   tuning (bench)\n"
    "sensor <vMin> <vMax> <kPaMin> <kPaMax>   sensor transfer function\n"
    "config       show settings");
}

void printConfig() {
  Serial.print("start="); Serial.print(cfg.startPsi);
  Serial.print(" gain="); Serial.print(cfg.gain);
  Serial.print(" max="); Serial.print(cfg.maxOffsetPsi);
  Serial.print(" baro="); Serial.print(baroKpa);
  Serial.print(" vcc="); Serial.print(vcc, 3);
  Serial.print(" sensor="); Serial.print(sensor.vMin); Serial.print("-"); Serial.print(sensor.vMax);
  Serial.print("V "); Serial.print(sensor.kPaMin); Serial.print("-"); Serial.print(sensor.kPaMax);
  Serial.print("kPa iat="); Serial.print(live.iatF);
  Serial.print(" cool="); Serial.print(live.coolantF);
  Serial.print(" knock="); Serial.println(live.timingDropDeg);
}

void handleSerial() {
  static char buf[64];
  static int len = 0;
  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\r') continue;
    if (ch != '\n' && len < (int)sizeof(buf) - 1) { buf[len++] = ch; continue; }
    buf[len] = 0;
    len = 0;
    // Parse "cmd a b c d" with strtok/atof (float scanf is not enabled on this core).
    float v[4] = {0, 0, 0, 0};
    int n = 0;
    char *tok = strtok(buf, " \t");
    if (!tok) continue;
    String s(tok);
    n = 1;
    while (n < 5 && (tok = strtok(nullptr, " \t"))) v[n++ - 1] = atof(tok);
    float a = v[0], b = v[1], c = v[2], d = v[3];
    if (s == "help") printHelp();
    else if (s == "status") printStatus();
    else if (s == "config") printConfig();
    else if (s == "stream") stream = !stream;
    else if (s == "arm") { forceOff = false; tryArm(lastVin * lastEcuRef / 5.0f); }
    else if (s == "off") { forceOff = true; setRelay(false); hardFault = "turned off by command"; Serial.println("Off: factory signal."); }
    else if (s == "on") { forceOff = false; Serial.println("Type 'arm' to engage."); }
    else if (s == "vcc" && n >= 2) vcc = a;
    else if (s == "baro" && n >= 2) baroKpa = a;
    else if (s == "iat" && n >= 2) { live.iatF = a; liveStamp = millis(); }
    else if (s == "cool" && n >= 2) { live.coolantF = a; liveStamp = millis(); }
    else if (s == "knock" && n >= 2) { live.timingDropDeg = a; liveStamp = millis(); }
    else if (s == "start" && n >= 2) cfg.startPsi = a;
    else if (s == "gain" && n >= 2) cfg.gain = constrain(a, 0.0f, 0.6f);
    else if (s == "max" && n >= 2) cfg.maxOffsetPsi = constrain(a, 0.0f, 4.0f);
    else if (s == "sensor" && n >= 5) { sensor.vMin = a; sensor.vMax = b; sensor.kPaMin = c; sensor.kPaMax = d; }
    else { Serial.print("Unknown or missing value: "); Serial.println(s); continue; }
    if (s != "help" && s != "status" && s != "config" && s != "stream") Serial.println("ok");
  }
}
