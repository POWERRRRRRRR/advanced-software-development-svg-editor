import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxTag } from '../src/plugins/box-tag/BoxTag.js';
import { Host } from './Host.js';
test('box tag: independent of box implementation and other decorators', async () => {
  const tag = new BoxTag().prepare();
  assert.equal(tag(), '');
  assert.equal(tag({ kind: 'box' }), '(box)');
  assert.equal(tag({ kind: 'g' }), '');
  const h = await Host.with('box-tag');
  await h.run('init');
  await h.run('create g n');
  assert.equal(await h.run('tree'), 'svg (800x600)\n└── g#n');
});
