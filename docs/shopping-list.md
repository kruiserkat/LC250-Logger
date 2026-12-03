# Shopping list (2026-12-03)

Spreadsheet version with store links and a running total: docs/shopping-list.xlsx
Wiring drawings and assembly steps: docs/assembly.html

Prices are approximate. Any of the listed stores works; Digi-Key / Mouser are best for the small
parts if you'd rather not buy kits.

## Now: bench + listen-only sensor logger
| Part | What to search / part no. | Where | ~Price |
|---|---|---|---|
| Arduino Uno R4 WiFi | ABX00087 | store.arduino.cc, Amazon, Digi-Key, Mouser, Adafruit, SparkFun | $28 |
| 100 kΩ 1% metal-film resistors (need 8) | "100k 1% metal film resistor" (or a 1% assortment kit) | Amazon, Digi-Key, Mouser | $6–10 |
| 100 nF ceramic capacitors (need 4) | "0.1uF 50V ceramic capacitor" (or an assortment kit) | Amazon, Digi-Key, Mouser | $6–10 |
| 10 kΩ potentiometer (bench "sensor") | "10k linear potentiometer breadboard" | Amazon, Adafruit, SparkFun | $1–5 |
| 5 V single-channel relay module, SPDT, optocoupler, screw terminals | "5V 1 channel relay module optocoupler" (pick high-level trigger, or note it for `RELAY_ACTIVE_HIGH`) | Amazon | $6–8 |
| Rail-to-rail op-amp, DIP-8 (only if the DAC sags under load) | MCP6002-I/P | Digi-Key, Mouser | $1 |
| Breadboard + jumper wires (M-M, M-F) | "half size breadboard jumper wire kit" | Amazon, Adafruit | $10 |
| Back-probe pins for your meter | "automotive back probe pin kit" | Amazon, auto parts stores, Harbor Freight | $10–25 |
| 12 V USB-C adapter for the cab | any 12 V outlet USB-C adapter, 2 A+ | Amazon, any auto store | $10 |
| USB-C data cable (programming) | data cable, not charge-only | anywhere | $5–10 |

## Later: piggyback for the truck (don't buy until stage 2 is done)
Depends on what we learn about the sensor and its connector:
- Plug-in adapter harness / pigtails matching the sensor connector (identify connector first)
- Perfboard or a small custom PCB, automotive enclosure (IP65+), cable glands
- Fused 12 V feed, automotive 12 V -> 5 V regulator with surge/load-dump protection
- Automotive-rated relay or analog switch for the bypass
