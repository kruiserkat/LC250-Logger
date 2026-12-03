import test from 'node:test';
import assert from 'node:assert/strict';
import { PID_BY_CODE, decodeSupportBitmap, DERIVED } from '../app/pids.js';
import { cleanLines, parseMode01, parseDtcs, decodeDtc, replyError, Elm327 } from '../app/elm327.js';
import { SimTransport } from '../app/transports.js';

test('decodes RPM and temperatures', () => {
  assert.equal(PID_BY_CODE['0C'].decode([0x1a, 0xf8]), 1726);
  assert.equal(PID_BY_CODE['05'].decode([0x7b]), 83);
  assert.equal(PID_BY_CODE['0E'].decode([0x80]), 0);
});

test('boost = MAP - baro in psi', () => {
  const b = DERIVED[0].compute({ map: 200, baro: 100 });
  assert.ok(Math.abs(b - 14.5038) < 1e-3);
});

test('support bitmap', () => {
  assert.deepEqual(decodeSupportBitmap(0x40, [0x44, 0, 0, 0x30]), ['42', '46', '5B', '5C']);
  assert.ok(decodeSupportBitmap(0, [0x1e, 0x3f, 0x80, 0x01]).includes('20'));
});

test('parses replies with echo, spaces and several modules answering', () => {
  const lines = cleanLines('SEARCHING...\r41 0C 1A F8\r41 0C 00 00\r\r>');
  assert.deepEqual(parseMode01(lines, '0C'), [0x1a, 0xf8]);
  assert.equal(replyError(cleanLines('NO DATA\r>')), 'NODATA');
});

test('trouble codes, single and multi-frame', () => {
  assert.equal(decodeDtc(0x01, 0x33), 'P0133');
  assert.equal(decodeDtc(0xc1, 0x00), 'U0100');
  assert.deepEqual(parseDtcs(['43020133C100']), ['P0133', 'U0100']);
  assert.deepEqual(parseDtcs(['4300']), []);
  const multi = ['00A', '0:43040133C100', '1:03000420000000'];
  assert.deepEqual(parseDtcs(multi), ['P0133', 'U0100', 'P0300', 'P0420']);
});

test('end-to-end against the simulator', async () => {
  const elm = new Elm327(new SimTransport());
  const info = await elm.init();
  assert.equal(info.protocol, 'A6');
  const sup = await elm.supportedPids();
  for (const p of ['0C', '0B', '33', '5B', '42']) assert.ok(sup.has(p), p);
  const rpm = await elm.readPid('0C');
  assert.ok(rpm >= 700 && rpm <= 5000);
  const codes = await elm.readCodes();
  assert.deepEqual(codes, { stored: [], pending: ['P0133'] });
});

test('power estimate from airflow', () => {
  const hp = DERIVED.find((d) => d.key === 'hpEst');
  assert.ok(Math.abs(hp.compute({ maf: 150 }) - 195) < 1e-9);
});
