# Bench box parts (no soldering)

Everything plugs together with jumper wires, a breadboard and screw terminals.

| Part | Why | Approx. |
|---|---|---|
| Arduino Uno R4 WiFi | 5 V board (same voltage as the sensor) with a built-in 12-bit DAC (output) and 14-bit ADC (input), plus Bluetooth to talk to the logger app. No extra converter chips needed. | $28 |
| Half-size breadboard + jumper wire kit (male-male and male-female) | Connections without soldering | $10 |
| 10 kΩ potentiometer, breadboard type | Stands in for the boost sensor on the bench (turn it = change "boost") | $1–5 |
| 5 V single-channel relay module, screw terminals, optocoupler | Failsafe bypass: unpowered = sensor wired straight to ECU | $6 |
| USB-C cable | Power + programming from your computer | have / $5 |
| Back-probe pins for your multimeter | Stage 2: read the sensor wire on the truck without cutting or piercing it | $10 |

How it is wired (bench):
- Potentiometer ends to 5V and GND, wiper = "sensor signal" -> Arduino A1 (ADC) and relay NC.
- Arduino A0 (DAC out) -> relay NO.
- Relay COM -> "ECU input" (on the bench, the multimeter).
- Relay control -> Arduino D7. Relay energized only while the box is healthy.

Note: on the truck, the sensor runs from the ECU's 5 V reference, not the Arduino's. The
firmware will also measure that reference (ratiometric correction) before stage 4.
Truck wiring will use a plug-in adapter harness so no factory wires are cut.
