// Connects to the listen-only sensor logger (firmware/sensor_logger) over Bluetooth.
// Packet format: see firmware/sensor_logger/packet.h.

export const SENSOR_SERVICE = '6c323530-0001-4b8e-9a51-7c2e1f0a9b01';
export const SENSOR_DATA = '6c323530-0002-4b8e-9a51-7c2e1f0a9b01';

/** Decode a 12-byte packet (DataView) into volts. */
export function decodePacket(dv) {
  const sig1 = dv.getInt16(4, true) / 1000;
  const ref = dv.getInt16(6, true) / 1000;
  const sig2 = dv.getInt16(10, true) / 1000;
  return {
    tMs: dv.getUint32(0, true),
    sig1, ref, sig2,
    gnd: dv.getInt16(8, true) / 1000,
    // Signal scaled to an exact 5.000 V reference, so readings compare across supply drift.
    sig1Norm: ref > 1 ? (sig1 / ref) * 5 : null,
    sig2Norm: ref > 1 ? (sig2 / ref) * 5 : null,
  };
}

export class SensorBox {
  async connect(onReading, onDisconnect) {
    this.device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [SENSOR_SERVICE] }, { namePrefix: 'LC250' }],
      optionalServices: [SENSOR_SERVICE],
    });
    this.device.addEventListener('gattserverdisconnected', () => onDisconnect?.());
    const server = await this.device.gatt.connect();
    const ch = await (await server.getPrimaryService(SENSOR_SERVICE)).getCharacteristic(SENSOR_DATA);
    ch.addEventListener('characteristicvaluechanged', (e) => onReading(decodePacket(e.target.value)));
    await ch.startNotifications();
    return this.device.name || 'Sensor box';
  }
  disconnect() { this.device?.gatt?.disconnect(); }
}

/** Demo stand-in: turns the simulated manifold pressure into sensor voltages. */
export class SimSensorBox {
  constructor(getValues) { this.getValues = getValues; }
  async connect(onReading) {
    const t0 = Date.now();
    this.timer = setInterval(() => {
      const v = this.getValues();
      const kpa = v.map ?? 101;
      const ref = 4.98 + Math.sin((Date.now() - t0) / 3000) * 0.01;
      const volts = (k) => (0.5 + ((k - 20) * 4) / 280) * (ref / 5); // placeholder 3-bar sensor
      const buf = new DataView(new ArrayBuffer(12));
      buf.setUint32(0, Date.now() - t0, true);
      buf.setInt16(4, Math.round(volts(kpa + 3) * 1000), true);  // boost sensor: before throttle
      buf.setInt16(6, Math.round(ref * 1000), true);
      buf.setInt16(8, 4, true);
      buf.setInt16(10, Math.round(volts(kpa) * 1000), true);     // manifold sensor
      onReading(decodePacket(buf));
    }, 50);
    return 'Demo sensor box';
  }
  disconnect() { clearInterval(this.timer); }
}
