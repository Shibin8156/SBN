import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_SVG_TEMPLATES } from './svgLayers.ts';
import { BLUEPRINT_LIMITS, stripUndefinedForFirestore } from './firebaseSync.ts';

test('starter SVG templates contain grouped layers and text elements with no scripts', () => {
  assert.ok(STARTER_SVG_TEMPLATES.length >= 2);
  for (const tpl of STARTER_SVG_TEMPLATES) {
    assert.ok(tpl.svg.includes('<svg'));
    assert.ok(tpl.svg.includes('<g '));
    assert.ok(tpl.svg.includes('<text '));
    assert.equal(/<script/i.test(tpl.svg), false);
    assert.ok(tpl.svg.length <= BLUEPRINT_LIMITS.layerSvgMax);
  }
});

test('stripUndefinedForFirestore removes nested undefined keys without dropping valid values', () => {
  const input = {
    a: 1,
    b: undefined,
    nested: {
      keep: 'hello',
      drop: undefined,
      arr: [{ x: 10, y: undefined }, { x: 0 }],
    },
  };
  const cleaned = stripUndefinedForFirestore(input) as Record<string, unknown>;
  assert.equal('b' in cleaned, false);
  const nested = cleaned.nested as { keep: string; drop?: unknown; arr: Array<Record<string, unknown>> };
  assert.equal(nested.keep, 'hello');
  assert.equal('drop' in nested, false);
  assert.equal('y' in nested.arr[0], false);
  assert.equal(nested.arr[0].x, 10);
  assert.equal(nested.arr[1].x, 0);
});

test('BLUEPRINT_LIMITS enforces strict Firestore ID regex', () => {
  assert.equal(BLUEPRINT_LIMITS.idPattern.test('user_123-ABC'), true);
  assert.equal(BLUEPRINT_LIMITS.idPattern.test('../bad/path'), false);
  assert.equal(BLUEPRINT_LIMITS.idPattern.test(''), false);
});
