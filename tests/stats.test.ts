import assert from 'node:assert/strict';
import test from 'node:test';
import { Host } from './Host.js';

test('stats only: DFS order, empty containers, history and disabled help', async () => {
  const bare = await Host.with();
  assert.equal(await bare.run('stats'), 'error: unknown command: stats');
  assert.doesNotMatch(await bare.run('help'), /^stats$/m);
  const h = await Host.with('stats');
  assert.match(await h.run('help'), /^stats$/m);
  assert.equal(await h.run('dir'), 'error: unknown command: dir');
  await h.run('init');
  assert.equal(await h.run('stats'), '(total 0, containers 0)');
  for (const c of [
    'create g p',
    'create circle c 1 2 3',
    'create g a in p',
    'create rect r 0 0 1 2 in a',
    'create rect s 1 2 3 4',
  ])
    await h.run(c);
  assert.equal(await h.run('stats'), 'rect: 2  circle: 1  (total 3, containers 2)');
  assert.match(await h.run('stats extra'), /^error:/);
  await h.run('undo');
  assert.equal(await h.run('stats'), 'rect: 1  circle: 1  (total 2, containers 2)');
  await h.run('redo');
  assert.equal(h.session.document.count, 5);
});
