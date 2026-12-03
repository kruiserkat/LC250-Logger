// Standard OBD-II Mode 01 PIDs used by the dashboard.
// Each decoder receives the data bytes after "41 <pid>".
// Toyota enhanced (Mode 22) IDs go in TOYOTA_PIDS once confirmed on the truck.

export const PIDS = [
  { pid: '0C', key: 'rpm',       name: 'RPM',            unit: 'rpm',  bytes: 2, decode: ([a, b]) => (256 * a + b) / 4, min: 0, max: 6000 },
  { pid: '0D', key: 'speed',     name: 'Speed',          unit: 'km/h', bytes: 1, decode: ([a]) => a, min: 0, max: 200 },
  { pid: '0B', key: 'map',       name: 'Manifold press.', unit: 'kPa',  bytes: 1, decode: ([a]) => a, min: 0, max: 255 },
  { pid: '33', key: 'baro',      name: 'Barometric',     unit: 'kPa',  bytes: 1, decode: ([a]) => a, min: 60, max: 110 },
  { pid: '04', key: 'load',      name: 'Engine load',    unit: '%',    bytes: 1, decode: ([a]) => (a * 100) / 255, min: 0, max: 100 },
  { pid: '11', key: 'throttle',  name: 'Throttle',       unit: '%',    bytes: 1, decode: ([a]) => (a * 100) / 255, min: 0, max: 100 },
  { pid: '05', key: 'coolant',   name: 'Coolant',        unit: '°C',   bytes: 1, decode: ([a]) => a - 40, min: -40, max: 130 },
  { pid: '0F', key: 'iat',       name: 'Intake air',     unit: '°C',   bytes: 1, decode: ([a]) => a - 40, min: -40, max: 100 },
  { pid: '46', key: 'ambient',   name: 'Ambient',        unit: '°C',   bytes: 1, decode: ([a]) => a - 40, min: -40, max: 60 },
  { pid: '0E', key: 'timing',    name: 'Timing advance', unit: '°',    bytes: 1, decode: ([a]) => a / 2 - 64, min: -20, max: 50 },
  { pid: '06', key: 'stft',      name: 'Short fuel trim', unit: '%',   bytes: 1, decode: ([a]) => ((a - 128) * 100) / 128, min: -25, max: 25 },
  { pid: '07', key: 'ltft',      name: 'Long fuel trim', unit: '%',    bytes: 1, decode: ([a]) => ((a - 128) * 100) / 128, min: -25, max: 25 },
  { pid: '10', key: 'maf',       name: 'Mass airflow',   unit: 'g/s',  bytes: 2, decode: ([a, b]) => (256 * a + b) / 100, min: 0, max: 300 },
  { pid: '42', key: 'volts',     name: 'Module voltage', unit: 'V',    bytes: 2, decode: ([a, b]) => (256 * a + b) / 1000, min: 10, max: 16 },
  { pid: '5B', key: 'hvSoc',     name: 'Hybrid battery', unit: '%',    bytes: 1, decode: ([a]) => (a * 100) / 255, min: 0, max: 100 },
  { pid: '5C', key: 'oil',       name: 'Oil temp',       unit: '°C',   bytes: 1, decode: ([a]) => a - 40, min: -40, max: 150 },
];

// Values computed from other values (not requested from the truck).
export const DERIVED = [
  {
    key: 'boost', name: 'Boost', unit: 'psi', min: -15, max: 25,
    needs: ['map', 'baro'],
    compute: (v) => (v.map - v.baro) * 0.145038,
  },
  {
    // Rough engine power from airflow: about 1.3 hp at the crank per g/s of air
    // (rich full-throttle mixture, typical gasoline efficiency). Only meaningful at
    // full throttle, engine only (not the hybrid motor), and only for before/after
    // comparisons on the same truck: an aftermarket intake can shift the airflow reading.
    key: 'hpEst', name: 'Est. engine power', unit: 'hp', min: 0, max: 350,
    needs: ['maf'],
    compute: (v) => v.maf * HP_PER_GPS,
  },
];

export const HP_PER_GPS = 1.3;
// Throttle above this counts as a full-throttle pull for the peak power reading.
export const WOT_THROTTLE_PCT = 85;

// Placeholder for Toyota enhanced data (Mode 22). Fill in after testing on the truck.
// Example shape: { header: '7E0', did: '1234', key: 'x', name: 'X', unit: '', decode: (bytes) => ... }
export const TOYOTA_PIDS = [];

export const PID_BY_CODE = Object.fromEntries(PIDS.map((p) => [p.pid, p]));

/** Parse a hex string like "1AF8" into bytes [0x1A, 0xF8]. */
export function hexToBytes(hex) {
  const out = [];
  for (let i = 0; i + 1 < hex.length; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
  return out;
}

/**
 * Decode the support bitmap from a "01 00/20/40/..." reply.
 * base is the PID number the request was for (0x00, 0x20, ...).
 * Returns the supported PID codes as two-digit uppercase hex strings.
 */
export function decodeSupportBitmap(base, bytes) {
  const supported = [];
  for (let i = 0; i < 32; i++) {
    const byte = bytes[Math.floor(i / 8)];
    if (byte & (0x80 >> (i % 8))) supported.push((base + i + 1).toString(16).toUpperCase().padStart(2, '0'));
  }
  return supported;
}
