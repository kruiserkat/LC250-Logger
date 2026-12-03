import test from 'node:test';
import assert from 'node:assert/strict';
import { decodePacket } from '../app/sensorbox.js';

// Same bytes the C++ encoder must produce (firmware/test/packet_test.cpp).
export const PACKET_HEX = '40e20100d2047413f9ff9cff';

test('decodes the sensor box packet', () => {
  const bytes = Uint8Array.from(PACKET_HEX.match(/../g).map((h) => parseInt(h, 16)));
  const r = decodePacket(new DataView(bytes.buffer));
  assert.equal(r.tMs, 123456);
  assert.equal(r.sig1, 1.234);
  assert.equal(r.ref, 4.98);
  assert.equal(r.gnd, -0.007);
  assert.equal(r.sig2, -0.1);
  assert.ok(Math.abs(r.sig1Norm - (1.234 / 4.98) * 5) < 1e-12);
});
