# Phase 2 research: boost piggyback (2026-12-02)

## Correction to the original plan
The plan assumed the engine computer (ECU) could not be reflashed. That is wrong:
COBB sells an Accessport for the 2024–2026 Land Cruiser hybrid (engine and transmission
tuning, about $770–785), and EcuTek/COBB custom tunes exist for the T24A-FTS.

## What already exists for the LC250 (2.4L T24A-FTS i-FORCE MAX)
| Product | Type | Notes |
|---|---|---|
| Burger Tuning JB4 | Piggyback, plugs into sensor harness + CAN | Adjusts boost/timing/fuel; maps incl. E85; removable; vendor claims up to ~60 whp |
| COBB Accessport | ECU + transmission reflash | Off-the-shelf and custom maps; also logs data |
| STILLEN TruControl | Inline module (Tacoma listed) | Claims +35 hp / +58 lb-ft; check for LC250 fit |
| ChipWerke | Piggyback | Lists i-FORCE MAX platforms; LC250 fit unconfirmed |

Performance figures are vendor claims, not verified.

## Boost sensor (unconfirmed for LC250)
- Toyota part 89421-78030 "turbocharger boost sensor", listed for 2.4L Tacoma/4Runner/Land Cruiser, at the intercooler.
- The JB4 Tacoma guide mentions two pressure-sensor connections (near the oil dipstick and near the top of the radiator).
- Needs confirming against the LC250 repair manual or by inspection.

## Risks of a home-built piggyback
- The engine computer cross-checks pressure, airflow and throttle; a faked sensor signal can set codes or limp mode.
- No knock or timing safeguards unless we build them; commercial units already monitor these over CAN.
- Hybrid system: extra engine torque goes through the hybrid transmission/motor; limits are unknown.
- Warranty: Toyota can deny powertrain claims if a modification caused damage.
- Legal: none of these products has a California (CARB) approval number found so far; under federal law,
  changing engine calibration without one is technically not road-legal anywhere in the US.

## Sources
- https://x-ph.com/burger-tuning-jb4-for-2024-toyota-land-cruiser-2-4l-turbo/
- https://www.nforcd.com/products/jb4-for-toyota-land-cruiser-2-4l-turbo
- https://www.cobbtuning.com/products/accessport-for-toyota-land-cruiser-2024-2026-hybrid
- https://www.counterspacegarage.com/csg-ecutek-custom-tuning-for-toyota-tacoma-4runner-land-cruiser-prado-t24a-fts
- https://stillen.com/products/2024-toyota-tacoma-trucontrol-by-stillen-inline-power-module-tc201003
- https://toyotaparts.lakelandtoyota.com/oem-parts/toyota-turbocharger-boost-sensor-8942178030
- https://www.jb4tuned.com/instructions/Toyota_Tacoma_JB4_Guide.pdf (could not be opened from this session)
- https://www.landcruiserforum.com/threads/ott-tune-now-available-for-the-lc250.6559/page-2

## Published gains for the parts already on this truck (researched 2026-12-03)
| Part | Published gain | Caveats |
|---|---|---|
| Banks Ram-Air intake (#42291) | Banks dyno: 256.0 -> 279.2 whp (+23.2); elsewhere quoted +18.3 hp / +17.7 lb-ft | Non-hybrid 2024 Tacoma 2.4L, vendor test, no LC250 or hybrid data |
| Banks boost tubes (#26012) | No numbers published; "faster spool, less lag" | Owner reports of better response only |
| Rear resonator delete | No power data found for the LC250 | Marketed for sound (+8–12 dB) and clearance |

Sources: https://bankspower.com/products/ram-air-intake-system-42291-toyota-tacoma-2-4l ,
https://official.bankspower.com/insider_news/banks-ram-air-intake-2024-tacoma-4runner/ ,
https://bankspower.com/products/boost-tube-26012-toyota-tacoma-2-4l ,
https://www.tacoma4g.com/forum/threads/banks-ram-air-intake-for-the-4th-gen-tacoma-everything-you-need-to-know.20327/ ,
https://sxthelement.com/products/toyota-4runner-land-cruiser-trail-pipe-2024

## Boost sensor spec search (2026-12-03)
No published voltage-to-pressure curve found for Toyota 89421-78030 (T24A-FTS boost sensor).
- Toyota's repair manual (TIS) is the likely source; general Toyota procedure checks 4.5–5.5 V supply (VC–E2).
- Related Toyota/Denso turbo sensors are listed by aftermarket sellers as 5 V, roughly 0.5–4.5 V
  linear output over about 10–260 kPa (89421-71020) or 28–400 kPa (89421-20200), but sources conflict and
  these are different parts.
- Conclusion: measure it. Either on the truck (key-on = baro, plus logged pulls), or on the bench with a
  spare sensor and a hand pressure/vacuum pump against a reference gauge.

Sources: https://www.myautopartsfactory.com/es/product/turbo-boost-map-sensor-89421-71020-for-toyota-hilux-prado ,
https://www.onlinecarparts.co.uk/oenumber/8942120200.html , https://toyotamanuals.gitlab.io/RM0584E/htmlweb/rm0584e/rm/rm617e/m_tc_0004.pdf ,
https://fuelpartsdb.com/knowledge/boost-pressure-diagnostics/
