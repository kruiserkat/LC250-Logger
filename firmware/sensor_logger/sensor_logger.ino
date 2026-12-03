// LC250 sensor logger: LISTEN-ONLY firmware for Arduino Uno R4 WiFi.
//
// Records pressure-sensor voltages while driving. It never drives any pin connected
// to the truck: every truck connection goes into a high-impedance divider on an
// analog input. Nothing is sent to the ECU.
//
// Channels (each through a 100k/100k divider with 100 nF to GND at the pin):
//   A1  sensor 1 signal (boost sensor)
//   A2  sensor 5 V reference (from ECU)
//   A3  sensor ground (back-probed; NOT tied to Arduino GND, to avoid a ground loop)
//   A4  sensor 2 signal (optional, e.g. manifold pressure sensor)
// Arduino GND goes to chassis ground through its power supply.
//
// Output: CSV over USB serial (115200) and Bluetooth LE to the logger app, 20 times a second.

#include <ArduinoBLE.h>
#include "packet.h"

const int PIN_SIG1 = A1, PIN_REF = A2, PIN_GND = A3, PIN_SIG2 = A4;
const float DIVIDER = 2.0f;           // 100k/100k
const unsigned long SAMPLE_US = 1000;  // 1 kHz sampling
const int AVERAGE_N = 50;              // -> 20 Hz output

float vcc = 5.00f;  // Arduino 5 V rail; set with "vcc 4.98" from a meter reading

BLEService service(sensorpkt::SERVICE_UUID);
BLECharacteristic dataChar(sensorpkt::DATA_UUID, BLERead | BLENotify, sensorpkt::SIZE);
bool bleOk = false;

long sum[4] = {0, 0, 0, 0};
int count = 0;
unsigned long lastSample = 0;
bool serialCsv = true;

float pinVolts(long rawSum, int n) {
  return (rawSum / (float)n) * vcc / 16383.0f * DIVIDER;
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(14);
  // No pinMode(OUTPUT) anywhere: all truck-facing pins stay inputs.

  if (BLE.begin()) {
    BLE.setLocalName("LC250 Sensor");
    BLE.setDeviceName("LC250 Sensor");
    BLE.setAdvertisedService(service);
    service.addCharacteristic(dataChar);
    BLE.addService(service);
    BLE.advertise();
    bleOk = true;
  }
  Serial.println(bleOk ? "# LC250 sensor logger, Bluetooth advertising" : "# LC250 sensor logger, Bluetooth FAILED");
  Serial.println("# commands: vcc <V> | csv (toggle serial output)");
  Serial.println("t_ms,sig1_V,ref_V,gnd_V,sig2_V,sig1_ratio,sig2_ratio");
}

void handleSerial() {
  static char buf[32];
  static int len = 0;
  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\r') continue;
    if (ch != '\n' && len < (int)sizeof(buf) - 1) { buf[len++] = ch; continue; }
    buf[len] = 0;
    len = 0;
    if (strncmp(buf, "vcc ", 4) == 0) { vcc = atof(buf + 4); Serial.println("# ok"); }
    else if (strcmp(buf, "csv") == 0) serialCsv = !serialCsv;
  }
}

void loop() {
  if (bleOk) BLE.poll();
  handleSerial();

  unsigned long now = micros();
  if (now - lastSample < SAMPLE_US) return;
  lastSample = now;

  sum[0] += analogRead(PIN_SIG1);
  sum[1] += analogRead(PIN_REF);
  sum[2] += analogRead(PIN_GND);
  sum[3] += analogRead(PIN_SIG2);
  if (++count < AVERAGE_N) return;

  float sig1 = pinVolts(sum[0], count), ref = pinVolts(sum[1], count);
  float gnd = pinVolts(sum[2], count), sig2 = pinVolts(sum[3], count);
  sum[0] = sum[1] = sum[2] = sum[3] = 0;
  count = 0;

  // Voltages relative to the sensor's own ground; ratio to its own reference.
  sensorpkt::Reading r;
  r.tMs = millis();
  r.sig1mV = (int16_t)lroundf((sig1 - gnd) * 1000.0f);
  r.refmV = (int16_t)lroundf((ref - gnd) * 1000.0f);
  r.gndmV = (int16_t)lroundf(gnd * 1000.0f);
  r.sig2mV = (int16_t)lroundf((sig2 - gnd) * 1000.0f);

  if (bleOk && BLE.connected()) {
    uint8_t pkt[sensorpkt::SIZE];
    sensorpkt::encode(r, pkt);
    dataChar.writeValue(pkt, sensorpkt::SIZE);
  }

  if (serialCsv) {
    float refRel = r.refmV / 1000.0f;
    Serial.print(r.tMs); Serial.print(',');
    Serial.print(r.sig1mV / 1000.0f, 3); Serial.print(',');
    Serial.print(refRel, 3); Serial.print(',');
    Serial.print(r.gndmV / 1000.0f, 3); Serial.print(',');
    Serial.print(r.sig2mV / 1000.0f, 3); Serial.print(',');
    Serial.print(refRel > 1 ? r.sig1mV / 1000.0f / refRel : 0, 4); Serial.print(',');
    Serial.println(refRel > 1 ? r.sig2mV / 1000.0f / refRel : 0, 4);
  }
}
