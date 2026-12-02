# How a boost piggyback works

Try it: https://kruiserkat.github.io/lc250-logger/app/piggyback.html (made-up engine, for learning)

## The loop the ECU runs
1. The ECU picks a **target boost** from throttle, RPM, temperatures and fuel quality.
2. The **boost sensor** reports pressure as a voltage (typically 0.5 V = low, 4.5 V = high) on one wire.
3. The ECU moves the **wastegate** until the sensor reading equals the target.

## What the piggyback does
It cuts into that one signal wire. It reads the real voltage and sends the ECU a slightly
lower one when the engine is in boost. The ECU believes it is under target and closes the
wastegate more, so **real boost ends up higher by the amount hidden**. The ECU still controls
everything else (fuel, timing, knock protection) on its own.

Rules in `app/piggyback-core.js` (the same rules will run on the hardware):
- Below 5 psi: signal passes through untouched (idle, cruising, emissions tests behave stock).
- Above 5 psi: hide 20% of the extra boost, never more than 2 psi (placeholders, tuned later).
- Back off to pass-through instantly if intake air or coolant is too hot, the ECU pulls timing
  (likely knock), or the sensor voltage looks wrong; come back slowly.
- Hardware failsafe: a relay that connects sensor straight to ECU whenever the box is unpowered.

## Why small offsets matter
The ECU cross-checks the boost sensor against airflow. Hide too much and it sets a code and
goes into limp mode (the simulator shows this). That's also why commercial units adjust
more than one signal.

## Build stages (nothing touches the truck until the previous stage passes)
1. **Simulator** (done): learn the behavior.
2. **Measure the real sensor**: identify the wire, record voltage at idle and under boost (multimeter + logger).
3. **Bench box**: microcontroller + 16-bit ADC + 12-bit DAC + bypass relay, tested with a bench power supply and potentiometer standing in for the sensor.
4. **Truck, pass-through only**: box installed, offset forced to 0; logger confirms the ECU sees identical values, no codes.
5. **Truck, small offset**: 0.5 psi, then up in small steps, logging boost, timing, fuel trims and temperatures each time.
