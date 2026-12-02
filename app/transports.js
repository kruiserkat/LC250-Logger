// Transports: Bluetooth Low Energy adapter (OBDLink CX and most BLE ELM327 adapters)
// and a simulator for testing without the truck.

// Service UUIDs used by common BLE OBD adapters. The app finds the write and
// notify characteristics inside whichever one the adapter has.
const KNOWN_SERVICES = [
  '0000fff0-0000-1000-8000-00805f9b34fb', // OBDLink CX, many clones
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 style clones
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Vgate iCar Pro
  '000018f0-0000-1000-8000-00805f9b34fb',
];

export class BleTransport {
  constructor() {
    this.listeners = [];
    this.decoder = new TextDecoder();
    this.encoder = new TextEncoder();
  }

  static available() {
    return typeof navigator !== 'undefined' && !!navigator.bluetooth;
  }

  async connect(onDisconnect) {
    this.device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: KNOWN_SERVICES,
    });
    this.device.addEventListener('gattserverdisconnected', () => onDisconnect?.());
    const server = await this.device.gatt.connect();

    for (const uuid of KNOWN_SERVICES) {
      let service;
      try { service = await server.getPrimaryService(uuid); } catch { continue; }
      const chars = await service.getCharacteristics();
      const notify = chars.find((c) => c.properties.notify || c.properties.indicate);
      const write = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (notify && write) {
        this.writeChar = write;
        await notify.startNotifications();
        notify.addEventListener('characteristicvaluechanged', (e) => {
          const text = this.decoder.decode(e.target.value);
          this.listeners.forEach((fn) => fn(text));
        });
        return this.device.name || 'OBD adapter';
      }
    }
    throw new Error('Connected, but this adapter does not use a known OBD Bluetooth service.');
  }

  onData(fn) { this.listeners.push(fn); }

  async write(text) {
    const bytes = this.encoder.encode(text);
    for (let i = 0; i < bytes.length; i += 20) {
      const chunk = bytes.slice(i, i + 20);
      if (this.writeChar.properties.writeWithoutResponse) await this.writeChar.writeValueWithoutResponse(chunk);
      else await this.writeChar.writeValueWithResponse(chunk);
    }
  }

  disconnect() { this.device?.gatt?.disconnect(); }
}

/** Fake truck: answers ELM327 commands with plausible changing values. */
export class SimTransport {
  constructor() {
    this.listeners = [];
    this.t0 = Date.now();
  }

  onData(fn) { this.listeners.push(fn); }
  disconnect() {}

  _state() {
    const t = (Date.now() - this.t0) / 1000;
    const pull = Math.max(0, Math.sin(t / 4)); // periodic acceleration
    return {
      rpm: 800 + pull * 3800,
      speed: 40 + pull * 60,
      map: 35 + pull * 135,
      baro: 101,
      load: 20 + pull * 75,
      throttle: 12 + pull * 85,
      coolant: 88 + Math.sin(t / 30) * 3,
      iat: 32 + pull * 10,
      ambient: 22,
      timing: 18 - pull * 12,
      stft: Math.sin(t * 1.7) * 4,
      ltft: 2.3,
      maf: 4 + pull * 150,
      volts: 14.2,
      hvSoc: 55 + Math.sin(t / 20) * 10,
      oil: 95,
    };
  }

  _encode(pid, s) {
    const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).toUpperCase().padStart(2, '0');
    const h2 = (n) => { const v = Math.max(0, Math.min(65535, Math.round(n))); return h(v >> 8) + h(v & 0xff); };
    switch (pid) {
      case '00': return '1E3F8001';
      case '20': return '00002001';
      case '40': return '44000030'; // 42, 46, 5B, 5C
      case '0C': return h2(s.rpm * 4);
      case '0D': return h(s.speed);
      case '0B': return h(s.map);
      case '33': return h(s.baro);
      case '04': return h((s.load * 255) / 100);
      case '11': return h((s.throttle * 255) / 100);
      case '05': return h(s.coolant + 40);
      case '0F': return h(s.iat + 40);
      case '46': return h(s.ambient + 40);
      case '0E': return h((s.timing + 64) * 2);
      case '06': return h((s.stft * 128) / 100 + 128);
      case '07': return h((s.ltft * 128) / 100 + 128);
      case '10': return h2(s.maf * 100);
      case '42': return h2(s.volts * 1000);
      case '5B': return h((s.hvSoc * 255) / 100);
      case '5C': return h(s.oil + 40);
      default: return null;
    }
  }

  async write(text) {
    const cmd = text.trim().toUpperCase();
    let reply;
    if (cmd === 'ATI') reply = 'ELM327 v1.5 (simulator)';
    else if (cmd === 'ATDPN') reply = 'A6';
    else if (cmd.startsWith('AT')) reply = 'OK';
    else if (cmd === '03') reply = '4300';
    else if (cmd === '07') reply = '47010133';
    else if (cmd.startsWith('01')) {
      const pid = cmd.slice(2, 4);
      const data = this._encode(pid, this._state());
      reply = data ? `41${pid}${data}` : 'NO DATA';
    } else reply = '?';
    setTimeout(() => this.listeners.forEach((fn) => fn(reply + '\r\r>')), 15);
  }
}
