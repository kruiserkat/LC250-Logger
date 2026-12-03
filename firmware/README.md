# Piggyback bench firmware (Arduino Uno R4 WiFi)

**Bench only.** A pot stands in for the boost sensor, a meter for the ECU input.
Sensor values are placeholders until stage 2 measures the real LC250 sensor.

## Wiring
| Connection | Purpose |
|---|---|
| Pot: ends to 5V / GND, wiper -> **A1** and relay **NC** | fake sensor signal |
| **A0** (DAC) -> relay **NO**, and jumper **A0 -> A3** | modified signal + self-check readback |
| Relay **COM** -> meter + (meter - to GND) | "ECU input" |
| Relay module IN -> **D7**, VCC -> 5V, GND -> GND | bypass relay (energized = piggyback in circuit) |

Unpowered, reset or faulted, the relay drops and COM sees the pot directly (factory path).
If your relay module is low-level trigger, set `RELAY_ACTIVE_HIGH = false`. Check that the
module doesn't click on during power-up/reset before trusting the failsafe.

Note: the R4's DAC pin has limited drive. It's fine into a meter or ECU input (high impedance);
measure A0 under load before the truck stage, and add a rail-to-rail op-amp buffer if it sags.

## Upload
Arduino IDE 2 -> Boards Manager -> "Arduino UNO R4 Boards" -> open `piggyback_bench/piggyback_bench.ino`
-> select **Arduino UNO R4 WiFi** -> Upload. Open Serial Monitor at 115200, line ending "Newline".

## Bench test checklist
1. Measure the board's 5V pin, then type `vcc 4.98` (your reading). `stream` shows live status.
2. After ~1 s the relay clicks on ("Armed"). Pot low (below about 2.15 V = 5 psi with the placeholder sensor): meter = pot voltage (pass-through).
3. Turn pot up past the start point: `vout` drops below `vin`, growing to the 2 psi cap (~0.20 V) by about 3.15 V. Meter should match `vout`.
4. `iat 150` -> `fault=intake air too hot`, hidden = 0 instantly. `iat 100` -> ramps back over ~10 s.
5. `knock 5` -> same, then `knock 0`.
6. Pull the A0->A3 jumper while boosting -> HARD FAULT, relay drops, meter = pot. `arm` to re-engage after replacing it.
7. Unplug USB -> relay drops, meter = pot.
8. `off` -> pure pass-through until `arm`.

## Tests (run on a PC)
`npm run test:firmware` compares the C++ rules with the simulator's JavaScript on 5,000 random steps
and compile-checks the sketch against stand-in Arduino headers. It doesn't replace compiling
in the Arduino IDE.

## Before any truck use (not done yet)
- Measure the real sensor (stage 2) and set `sensor ...` values.
- `USE_ECU_REF = true` with a 2:1 divider from the ECU 5 V reference to A2.
- `REQUIRE_LIVE_DATA = true` with real temperatures/timing fed in (from OBD via the logger).
- Soldered board, sealed enclosure, fused and filtered 12 V supply, plug-in adapter harness.

---

# Sensor logger (listen-only): `sensor_logger/`

Records pressure-sensor voltages on a drive. **Never outputs anything to the truck**: no pin is
set as an output, the DAC and relay aren't used, and every truck connection goes into a
high-impedance divider. Separate sketch on purpose, so the piggyback code isn't even on the board.

## Wiring (back-probe, nothing cut)
Each channel: probe -> 100 kΩ -> analog pin -> 100 kΩ -> Arduino GND, with 100 nF from the pin to GND.
(~200 kΩ load on the sensor wire; ~30 Hz filter; logs at 20 Hz.)

| Pin | Probe |
|---|---|
| A1 | sensor 1 signal (boost sensor) |
| A2 | sensor 5 V reference |
| A3 | sensor ground (do NOT tie to Arduino GND: avoids a ground loop; offset is measured instead) |
| A4 | sensor 2 signal (optional, e.g. manifold pressure sensor; same 5 V ref / ground) |
| GND | chassis ground (via the 12 V USB power adapter) |

The board reports each signal relative to the sensor's own ground, and "ref-corrected" values
scaled to an exact 5.000 V reference, so supply drift doesn't look like pressure changes.

## Use
- Upload `sensor_logger/sensor_logger.ino` (Arduino IDE: install the **ArduinoBLE** library).
- Power from a 12 V USB adapter in the cab. It advertises as **LC250 Sensor**.
- Logger app: **Connect adapter** (OBD), then **Connect sensor box**, then **Start logging**.
  The CSV gets `sb1n_V`, `sb2n_V`, `sb1_V`, `sbRef_V`, `sbGnd_V` next to the OBD columns, same timeline.
- Without the phone: Serial Monitor (115200) prints the same data as CSV; `vcc 4.98` sets the
  measured Arduino 5 V rail for better accuracy.

## Bench check before the truck
Pot between 5V and GND as "sensor": wiper to A1 and A4's divider, 5V to A2's divider, GND to A3's
divider. Readings should match your meter within ~10–20 mV; ground offset near 0.
