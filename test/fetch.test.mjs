import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReply } from '../tools/fetch-osm.mjs';

const reply = (extra) => JSON.stringify({ elements: Array(1500).fill({}), ...extra });

test('balasan Overpass utuh diterima; yang setengah jadi atau kosong ditolak', () => {
  assert.equal(checkReply(reply()).length, 1500);
  assert.throws(() => checkReply(reply({ remark: 'runtime error: Query timed out' })), /data lama dipertahankan/);
  assert.throws(() => checkReply(JSON.stringify({ elements: [] })), /data lama dipertahankan/);
});
