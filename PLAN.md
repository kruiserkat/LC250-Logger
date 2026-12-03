# LC250 Tuner Project

Vehicle: 2026 Toyota Land Cruiser LC250 (US), 2.4L turbo i-FORCE MAX hybrid (T24A-FTS)
Started: 2026-12-02

## Existing modifications (told 2026-12-02)
- Banks intake (filter box)
- Banks turbo tubes (charge piping): the boost sensor may now sit on a Banks tube/port, not the factory location
- Rear resonator removed; straight dump pipe ahead of the rear axle (downstream of the catalytic converters)
Baseline logs are of the truck as modified, not stock. Watch long-term fuel trims and intake air temperature.

## Phases
1. **Data logger / dashboard** (in progress)
   - Live data: boost/MAP, intake air temp, coolant temp, RPM, load, throttle,
     ignition timing, short- and long-term fuel trims, hybrid battery state of charge, trouble codes
   - CSV logging so runs can be compared before and after changes
2. **Piggyback (boost sensor signal)**: later, once phase 1 gives baseline data. Research: docs/piggyback-research.md
   (commercial options exist: JB4, COBB Accessport). Decision: build our own to learn, staged; see docs/piggyback-how-it-works.md. Simulator in app/piggyback.html
   - Emissions equipment and monitoring stay untouched
- Throttle/pedal controller: dropped (user does not want it)

## Hardware (proposed)
- OBD adapter: OBDLink CX (Bluetooth Low Energy, ~$80). It works with custom apps
  on both iPhone and Android, and reads Toyota enhanced (Mode 22) data.
- Standard OBD (Mode 01) gives the basics. Toyota-specific values such as boost
  and hybrid battery need Mode 22 IDs, which must be found or confirmed on the truck.

## Open items (one at a time)
- [x] Display device: computer or Android phone -> Chrome web app (Web Bluetooth), built in app/
- [x] Hosted on GitHub Pages: https://kruiserkat.github.io/lc250-logger/ (works on phone, 2026-12-02)
- [x] Units: °F and mph by default, toggle button to switch to metric
- [ ] Adapter purchased? (OBDLink CX, BLE model; not MX+/LX)
- [x] Bench firmware written (firmware/), logic matches simulator; not yet run on hardware
- [ ] Bench parts ordered (docs/bench-parts.md). User is an experienced electrician with a multimeter and soldering experience
- [ ] Confirm which Toyota Mode 22 IDs respond on this truck (needs a live session)
- [ ] Stage 2: identify boost sensor by back-probing (no wiring diagram): docs/stage2-sensor-id.md
- [x] Listen-only sensor logger written (firmware/sensor_logger) + "Connect sensor box" in app; not yet run on hardware
