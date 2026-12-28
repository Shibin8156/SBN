import test from 'node:test';
import assert from 'node:assert/strict';
import { floatToPcm16Base64, pcm16Base64ToFloat32 } from './scoobyLiveVoice';

test('floatToPcm16Base64 and pcm16Base64ToFloat32 round-trip accurately', () => {
  const input = new Float32Array([0, 0.5, -0.5, 0.99, -0.99, 0.125, -0.25]);
  const b64 = floatToPcm16Base64(input);
  assert.ok(b64.length > 0);
  const out = pcm16Base64ToFloat32(b64);
  assert.equal(out.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(
      Math.abs(out[i] - input[i]) < 0.001,
      `sample ${i}: expected ~${input[i]}, got ${out[i]}`
    );
  }
});
