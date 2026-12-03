# Stage 2: identify and measure the boost sensor (no wiring diagram)

Goal: find which sensor and which wire carries boost pressure, and get its voltage-to-pressure
curve (replaces the placeholder `SENSOR` values in the firmware and simulator).

## 1. Find the sensors
Toyota dealer parts listings (Land Cruiser 2.4L fitment, 2026-12-03):
- **89421-78030 "turbo pressure sensor", RIGHT side, "at intercooler"** = boost sensor (the one we want).
- **89421-78040, LEFT side, "at intake manifold"** = manifold pressure sensor.
Sources: https://parts.kendalltoyota.com/oem-parts/toyota-pressure-sensor-8942178030 ,
https://parts.olathetoyota.com/oem-parts/toyota-turbocharger-boost-sensor-8942178040
Confirm against the part number printed on the sensor body.

The 2.4 turbo has (at least) two 3-wire pressure sensors. Both are worth identifying:
- **Boost sensor** (Toyota 89421-78030, "turbocharger boost sensor"): parts listings place it at the
  **intercooler / charge pipe, right side**, i.e. *before* the throttle. Reads about atmospheric at idle.
- **Intake manifold pressure (MAP) sensor**: *after* the throttle. Reads vacuum at idle.
- The JB4 Tacoma guide mentions pressure-sensor connections near the oil dipstick and near the top
  of the radiator; use those spots as a starting point. Engine cover off.
This truck has Banks turbo tubes, so the boost sensor may be mounted on a Banks tube or
relocated from the factory spot; check the Banks install instructions too.
Note each sensor's location, connector shape and wire colors (photos).

## 2. Find the pins (back-probe only, don't pierce)
Ignition ON, engine off (READY not needed). Meter black lead on battery negative / chassis ground.
| Reading | Pin |
|---|---|
| ~5.0 V | 5 V reference from ECU |
| ~0 V (a few mV) | sensor ground (return to ECU, not chassis) |
| between, e.g. 1–2 V | **signal** |
Don't short the 5 V reference: other sensors usually share it, and it will set a handful of codes.

## 3. Tell the two sensors apart
Engine running (on the hybrid, the engine may stop at idle; use the logger's RPM to confirm it is
running, or turn on the A/C or heater fully to keep it running).
- Signal drops well below the key-on value at idle -> **MAP** (vacuum, after the throttle).
- Signal stays near the key-on value -> **boost sensor** (before the throttle).
Cross-check with the logger: PID 0B "Manifold press." should track the MAP sensor's voltage.

## 4. Record the curve
Write down key-on (engine off) voltage for each sensor along with the logger's baro reading.
Then get readings under boost: needs a passenger, or the listen-only sensor logger
(firmware/sensor_logger) recording the voltage during a
drive (see below), alongside the OBD logger. With 2+ points (key-on = baro, and boost points matched
against PID 0B where it applies) we can fit `vMin/vMax/kPaMin/kPaMax`.

## Record sheet
| Sensor | Location | Wire colors (ref / gnd / sig) | Key-on V | Idle V | Baro (kPa) |
|---|---|---|---|---|---|
| Boost | | | | | |
| MAP | | | | | |
