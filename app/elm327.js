// ELM327 command layer. Works over any transport with:
//   write(string): Promise<void>
//   onData(callback(string))
// Replies end with the ">" prompt.

import { PIDS, PID_BY_CODE, hexToBytes, decodeSupportBitmap } from './pids.js';

/** Clean raw ELM327 reply text into data lines (no echo, prompt, or status lines). */
export function cleanLines(raw) {
  return raw
    .replace(/>/g, '')
    .split(/[\r\n]+/)
    .map((l) => l.replace(/\s+/g, '').toUpperCase())
    .filter((l) => l && l !== 'SEARCHING...' && l !== 'OK' && !l.startsWith('BUSINIT'));
}

/** Reply contains an error rather than data. */
export function replyError(lines) {
  const bad = ['NODATA', 'STOPPED', '?', 'UNABLETOCONNECT', 'CANERROR', 'BUSERROR', 'ERROR'];
  const hit = lines.find((l) => bad.some((b) => l.includes(b)));
  return hit || null;
}

/**
 * Find the data bytes for a Mode 01 PID reply.
 * Several modules on a hybrid can answer the same request; the first valid one wins.
 */
export function parseMode01(lines, pid) {
  const prefix = '41' + pid;
  for (const line of lines) {
    const idx = line.indexOf(prefix);
    if (idx >= 0) return hexToBytes(line.slice(idx + prefix.length));
  }
  return null;
}

/** Join ISO-TP multi-frame lines ("0:..", "1:..") and single lines into one hex string per module. */
export function joinFrames(lines) {
  const singles = [];
  let multi = '';
  for (const line of lines) {
    const m = line.match(/^[0-9A-F]:(.*)$/);
    if (m) multi += m[1];
    else if (/^[0-9A-F]{3}$/.test(line)) continue; // byte-count line before multi-frame data
    else singles.push(line);
  }
  return multi ? [multi, ...singles] : singles;
}

/** Decode a two-byte trouble code like 0x01 0x33 into "P0133". */
export function decodeDtc(a, b) {
  const letter = 'PCBU'[a >> 6];
  const d1 = (a >> 4) & 0x3;
  const rest = ((a & 0x0f).toString(16) + b.toString(16).padStart(2, '0')).toUpperCase();
  return `${letter}${d1}${rest}`;
}

/** Parse a Mode 03/07/0A reply on CAN (response byte, count byte, then code pairs). */
export function parseDtcs(lines, responseByte = '43') {
  const codes = new Set();
  for (const msg of joinFrames(lines)) {
    const idx = msg.indexOf(responseByte);
    if (idx < 0) continue;
    const bytes = hexToBytes(msg.slice(idx + 2));
    const count = bytes[0] ?? 0;
    for (let i = 0; i < count; i++) {
      const a = bytes[1 + i * 2];
      const b = bytes[2 + i * 2];
      if (a === undefined || b === undefined) break;
      if (a === 0 && b === 0) continue;
      codes.add(decodeDtc(a, b));
    }
  }
  return [...codes];
}

export class Elm327 {
  constructor(transport, { timeoutMs = 4000, log = () => {} } = {}) {
    this.t = transport;
    this.timeoutMs = timeoutMs;
    this.log = log;
    this.buffer = '';
    this.pending = null;
    this.queue = Promise.resolve();
    this.t.onData((chunk) => this._onData(chunk));
  }

  _onData(chunk) {
    this.buffer += chunk;
    if (this.buffer.includes('>') && this.pending) {
      const reply = this.buffer;
      this.buffer = '';
      const p = this.pending;
      this.pending = null;
      clearTimeout(p.timer);
      p.resolve(reply);
    }
  }

  /** Send one command and get its cleaned reply lines. Commands are serialized. */
  send(cmd) {
    const run = () =>
      new Promise((resolve, reject) => {
        this.buffer = '';
        const timer = setTimeout(() => {
          this.pending = null;
          reject(new Error(`Timeout waiting for reply to ${cmd}`));
        }, this.timeoutMs);
        this.pending = { resolve, timer };
        this.t.write(cmd + '\r').catch((e) => {
          clearTimeout(timer);
          this.pending = null;
          reject(e);
        });
      }).then((raw) => {
        const lines = cleanLines(raw).filter((l) => l !== cmd.replace(/\s+/g, '').toUpperCase());
        this.log(`> ${cmd}  < ${lines.join(' | ')}`);
        return lines;
      });
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => {});
    return next;
  }

  async init() {
    await this.send('ATZ').catch(() => {}); // reset; some adapters reply slowly
    for (const cmd of ['ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT1', 'ATSP0']) await this.send(cmd);
    const version = (await this.send('ATI')).join(' ');
    // Trigger protocol search with a harmless request.
    await this.send('0100');
    const protocol = (await this.send('ATDPN')).join(' ');
    return { version, protocol };
  }

  /** Ask the truck which standard PIDs it supports. */
  async supportedPids() {
    const supported = new Set();
    for (let base = 0x00; base <= 0x40; base += 0x20) {
      const code = base.toString(16).toUpperCase().padStart(2, '0');
      const lines = await this.send('01' + code);
      if (replyError(lines)) break;
      const bytes = parseMode01(lines, code);
      if (!bytes) break;
      decodeSupportBitmap(base, bytes).forEach((p) => supported.add(p));
      if (!supported.has((base + 0x20).toString(16).toUpperCase().padStart(2, '0'))) break;
    }
    return supported;
  }

  /** Read one standard PID and return its decoded value, or null. */
  async readPid(pid) {
    const def = PID_BY_CODE[pid];
    const lines = await this.send('01' + pid);
    if (replyError(lines)) return null;
    const bytes = parseMode01(lines, pid);
    if (!bytes || bytes.length < def.bytes) return null;
    return def.decode(bytes);
  }

  async readCodes() {
    const stored = parseDtcs(await this.send('03'), '43');
    const pending = parseDtcs(await this.send('07'), '47');
    return { stored, pending };
  }
}

export { PIDS };
