import { Elm327 } from './elm327.js';
import { PIDS, DERIVED, WOT_THROTTLE_PCT } from './pids.js';
import { BleTransport, SimTransport } from './transports.js';
import { SensorBox, SimSensorBox } from './sensorbox.js';

const $ = (id) => document.getElementById(id);
const HISTORY = 120; // samples kept per sparkline
const BIG = new Set(['boost', 'rpm', 'hpPeak']);
// Poll fast-changing values every cycle, slow ones every Nth cycle.
const SLOW = new Set(['coolant', 'iat', 'ambient', 'ltft', 'volts', 'hvSoc', 'oil', 'baro']);
const SLOW_EVERY = 10;

const state = {
  elm: null,
  transport: null,
  running: false,
  supported: new Set(),
  values: {},
  history: {},
  logging: false,
  rows: [],
  logStart: 0,
  sensor: null,   // listen-only sensor box (firmware/sensor_logger)
};

// ---------- UI ----------

// Highest estimated power seen during a full-throttle pull. Tap the tile to reset.
const PEAK = { key: 'hpPeak', name: 'Peak est. power (full throttle) · tap to reset', unit: 'hp', min: 0, max: 350 };
// Sensor box channels: shown only while the sensor box is connected.
const SENSOR_DEFS = [
  { key: 'sb1n', name: 'Sensor 1 (ref-corrected)', unit: 'V', min: 0, max: 5, sensor: true },
  { key: 'sb2n', name: 'Sensor 2 (ref-corrected)', unit: 'V', min: 0, max: 5, sensor: true },
  { key: 'sb1', name: 'Sensor 1 signal (raw)', unit: 'V', min: 0, max: 5, sensor: true },
  { key: 'sbRef', name: 'Sensor 5 V reference', unit: 'V', min: 4.5, max: 5.5, sensor: true },
  { key: 'sbGnd', name: 'Sensor ground offset', unit: 'V', min: -0.1, max: 0.1, sensor: true },
];
const ALL = [...DERIVED, PEAK, ...PIDS, ...SENSOR_DEFS];
const ORDER = ['boost', 'rpm', 'hpPeak', 'sb1n', 'sb2n', 'hpEst', 'load', 'throttle', 'map', 'iat', 'coolant', 'timing', 'stft', 'ltft', 'maf', 'speed', 'hvSoc', 'volts', 'oil', 'ambient', 'baro', 'sb1', 'sbRef', 'sbGnd'];
const defs = ORDER.map((k) => ALL.find((d) => d.key === k)).filter(Boolean);

// ---------- Units ----------
// Values are kept in metric internally; conversion happens only for display and CSV.
const CONVERT = {
  '°C': { unit: '°F', fn: (v) => (v * 9) / 5 + 32 },
  'km/h': { unit: 'mph', fn: (v) => v * 0.621371 },
};
let imperial = localStorage.getItem('units') !== 'metric'; // US units by default

function shown(d, v) {
  const c = imperial && CONVERT[d.unit];
  return {
    unit: c ? c.unit : d.unit,
    value: v == null ? v : c ? c.fn(v) : v,
  };
}

function setUnits(toImperial) {
  imperial = toImperial;
  localStorage.setItem('units', imperial ? 'imperial' : 'metric');
  $('btnUnits').textContent = imperial ? 'Units: °F, mph' : 'Units: °C, km/h';
  for (const d of defs) {
    $('tile-' + d.key).querySelector('.unit').textContent = shown(d).unit;
    renderTile(d);
  }
}

function buildTiles() {
  $('tiles').innerHTML = '';
  for (const d of defs) {
    const el = document.createElement('div');
    el.className = 'tile na' + (BIG.has(d.key) ? ' big' : '');
    el.id = 'tile-' + d.key;
    if (d.sensor) el.hidden = true;
    el.innerHTML = `<div class="name">${d.name}</div><div class="value"><span>–</span><span class="unit">${d.unit}</span></div><canvas></canvas>`;
    $('tiles').append(el);
  }
}

function fmt(key, v) {
  if (v == null || Number.isNaN(v)) return '–';
  if (key === 'rpm' || key === 'speed' || key === 'hpEst' || key === 'hpPeak' || (imperial && ['coolant', 'iat', 'ambient', 'oil'].includes(key))) return Math.round(v).toString();
  if (key.startsWith('sb')) return v.toFixed(3);
  if (key === 'volts' || key === 'boost') return v.toFixed(1);
  return Math.abs(v) < 100 ? v.toFixed(1) : Math.round(v).toString();
}

function renderTile(d) {
  const el = $('tile-' + d.key);
  const v = state.values[d.key];
  el.classList.toggle('na', v == null);
  el.querySelector('.value span').textContent = fmt(d.key, shown(d, v).value);
  drawSpark(el.querySelector('canvas'), state.history[d.key] || [], d);
}

function drawSpark(canvas, data, d) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (data.length < 2) return;
  const lo = d.min, hi = d.max;
  ctx.strokeStyle = '#4ea1ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  data.forEach((v, i) => {
    const x = (i / (HISTORY - 1)) * w;
    const y = h - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (h - 2) - 1;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
}

function setStatus(text, cls) {
  $('status').textContent = text;
  $('status').className = 'status ' + cls;
}

function notice(text) {
  $('notice').hidden = !text;
  $('notice').textContent = text || '';
}

function log(line) {
  const pre = $('log');
  pre.textContent = (pre.textContent + line + '\n').split('\n').slice(-200).join('\n');
}

function setConnected(on) {
  $('btnConnect').hidden = on;
  $('btnDemo').hidden = on;
  $('btnDisconnect').hidden = !on;
  $('btnLog').disabled = !on && !state.sensor;
  $('btnCodes').disabled = !on;
}

// ---------- Connection ----------

async function start(transport, label) {
  state.transport = transport;
  state.elm = new Elm327(transport, { log });
  setStatus('Starting adapter…', 'busy');
  const { version, protocol } = await state.elm.init();
  log(`Adapter: ${version}, protocol ${protocol}`);
  setStatus('Checking supported data…', 'busy');
  state.supported = await state.elm.supportedPids();
  log('Supported PIDs: ' + [...state.supported].join(' '));
  setConnected(true);
  setStatus(`Connected: ${label}`, 'on');
  state.running = true;
  pollLoop();
}

async function connectBle() {
  notice('');
  if (!BleTransport.available()) {
    notice('This browser cannot use Bluetooth. Use Chrome on Android, Windows, macOS or Linux, opened over https or localhost.');
    return;
  }
  try {
    const t = new BleTransport();
    setStatus('Pick your adapter…', 'busy');
    const name = await t.connect(() => stop('Adapter disconnected'));
    await start(t, name);
  } catch (e) {
    setStatus('Not connected', 'err');
    notice(e.message);
    log('Error: ' + e.message);
  }
}

async function connectDemo() {
  notice('Demo mode: simulated values, not your truck.');
  try { await start(new SimTransport(), 'Demo'); } catch (e) { notice(e.message); }
}

function stop(reason = 'Not connected') {
  state.running = false;
  if (state.logging && !state.sensor) toggleLog();
  state.transport?.disconnect();
  state.transport = null;
  state.elm = null;
  setConnected(false);
  setStatus(reason, reason === 'Not connected' ? 'off' : 'err');
}

// ---------- Polling ----------

async function pollLoop() {
  const active = PIDS.filter((p) => state.supported.has(p.pid));
  const fast = active.filter((p) => !SLOW.has(p.key));
  const slow = active.filter((p) => SLOW.has(p.key));
  let cycle = 0;
  let count = 0;
  let rateT = performance.now();

  while (state.running) {
    const batch = cycle % SLOW_EVERY === 0 ? [...fast, ...slow] : fast;
    for (const p of batch) {
      if (!state.running) return;
      try {
        state.values[p.key] = await state.elm.readPid(p.pid);
        count++;
      } catch (e) {
        log('Error: ' + e.message);
      }
    }
    for (const d of DERIVED) {
      state.values[d.key] = d.needs.every((k) => state.values[k] != null) ? d.compute(state.values) : null;
    }
    const v = state.values;
    if (v.hpEst != null && v.throttle != null && v.throttle >= WOT_THROTTLE_PCT) {
      v.hpPeak = Math.max(v.hpPeak ?? 0, v.hpEst);
    }
    afterUpdate();

    const now = performance.now();
    if (now - rateT > 2000) {
      $('rate').textContent = `${((count * 1000) / (now - rateT)).toFixed(1)} readings/s`;
      count = 0;
      rateT = now;
    }
    cycle++;
    await new Promise((r) => setTimeout(r, 0));
  }
}

// Store history, redraw tiles and record a log row (called per poll cycle, or per
// sensor-box reading when the OBD adapter isn't connected).
function afterUpdate() {
  for (const d of defs) {
    const v = state.values[d.key];
    if (v == null) continue;
    const h = (state.history[d.key] ||= []);
    h.push(v);
    if (h.length > HISTORY) h.shift();
  }
  defs.forEach(renderTile);
  if (state.logging) recordRow();
}

// ---------- Sensor box (listen-only) ----------

function onSensorReading(r) {
  Object.assign(state.values, { sb1: r.sig1, sb1n: r.sig1Norm, sb2n: r.sig2Norm, sbRef: r.ref, sbGnd: r.gnd });
  if (!state.running) afterUpdate();
}

function showSensorTiles(on) {
  SENSOR_DEFS.forEach((d) => { $('tile-' + d.key).hidden = !on; });
  $('btnSensor').textContent = on ? 'Disconnect sensor box' : 'Connect sensor box';
}

async function toggleSensor() {
  if (state.sensor) return dropSensor();
  // In demo mode, connect a simulated sensor box that follows the simulated truck.
  const box = state.transport instanceof SimTransport ? new SimSensorBox(() => state.values) : new SensorBox();
  if (!(box instanceof SimSensorBox) && !BleTransport.available()) {
    notice('This browser cannot use Bluetooth. Use Chrome.');
    return;
  }
  try {
    const name = await box.connect(onSensorReading, () => dropSensor('Sensor box disconnected'));
    state.sensor = box;
    showSensorTiles(true);
    $('btnLog').disabled = false;
    log('Sensor box connected: ' + name);
  } catch (e) {
    notice(e.message);
    log('Sensor box error: ' + e.message);
  }
}

function dropSensor(reason) {
  state.sensor?.disconnect();
  state.sensor = null;
  for (const d of SENSOR_DEFS) state.values[d.key] = null;
  showSensorTiles(false);
  if (reason) notice(reason);
  if (!state.running) {
    if (state.logging) toggleLog();
    $('btnLog').disabled = true;
  }
}

// ---------- Logging ----------

function recordRow() {
  const t = ((Date.now() - state.logStart) / 1000).toFixed(2);
  state.rows.push([t, ...defs.map((d) => {
    const v = shown(d, state.values[d.key]).value;
    return v == null ? '' : +v.toFixed(3);
  })]);
}

function toggleLog() {
  state.logging = !state.logging;
  const btn = $('btnLog');
  if (state.logging) {
    state.rows = [];
    state.logStart = Date.now();
    state.logImperial = imperial;
    $('btnUnits').disabled = true; // keep one set of units per log file
    btn.textContent = 'Stop logging';
    btn.classList.add('recording');
    $('btnDownload').disabled = true;
  } else {
    btn.textContent = 'Start logging';
    $('btnUnits').disabled = false;
    btn.classList.remove('recording');
    $('btnDownload').disabled = state.rows.length === 0;
  }
}

function downloadCsv() {
  const unitOf = (d) => (state.logImperial && CONVERT[d.unit] ? CONVERT[d.unit].unit : d.unit);
  const header = ['time_s', ...defs.map((d) => `${d.key}_${unitOf(d).replace('°', 'deg').replace('/', 'per')}`)];
  const csv = [header, ...state.rows].map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  const stamp = new Date(state.logStart).toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.href = URL.createObjectURL(blob);
  a.download = `lc250-log-${stamp}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------- Trouble codes ----------

async function readCodes() {
  const box = $('codes');
  box.hidden = false;
  box.textContent = 'Reading codes…';
  try {
    const { stored, pending } = await state.elm.readCodes();
    const list = (arr) => (arr.length ? arr.map((c) => `<code>${c}</code>`).join('') : 'none');
    box.innerHTML = `<div><b>Stored:</b> ${list(stored)}</div><div><b>Pending:</b> ${list(pending)}</div>`;
  } catch (e) {
    box.textContent = 'Could not read codes: ' + e.message;
  }
}

// ---------- Wire up ----------

buildTiles();
$('tile-hpPeak').onclick = () => {
  state.values.hpPeak = null;
  state.history.hpPeak = [];
  renderTile(PEAK);
};
setUnits(imperial);
$('btnUnits').onclick = () => setUnits(!imperial);
$('btnConnect').onclick = connectBle;
$('btnDemo').onclick = connectDemo;
$('btnDisconnect').onclick = () => stop();
$('btnLog').onclick = toggleLog;
$('btnDownload').onclick = downloadCsv;
$('btnCodes').onclick = readCodes;
$('btnSensor').onclick = toggleSensor;
if (!BleTransport.available()) {
  notice('Bluetooth is not available in this browser. Demo mode still works. For the truck, use Chrome.');
}
