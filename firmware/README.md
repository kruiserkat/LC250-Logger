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
