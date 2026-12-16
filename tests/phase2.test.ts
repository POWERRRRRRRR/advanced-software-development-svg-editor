import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { Host } from './Host.js';
import { Group } from '../src/application/Public.js';

test('Runtime: malformed config falls back and a throwing package leaves later commands usable', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'svg-start-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const config = join(root, 'plugins.json');
  const run = () =>
    spawnSync(
      process.execPath,
      [
        '--import',
        import.meta.resolve('tsx'),
        resolve('src/bootstrap/Main.ts'),
        '--config',
        config,
      ],
      { cwd: root, input: 'init\ncreate g x\ntree\n', encoding: 'utf8' },
    );
  await writeFile(config, '{');
  const invalid = run();
  assert.equal(invalid.status, 0);
  assert.equal(invalid.stderr, 'error: invalid plugin config\n');
  assert.match(invalid.stdout, /g#x\n/);
  await mkdir(join(root, 'broken'));
  await writeFile(
    join(root, 'broken/package.json'),
    JSON.stringify({ name: 'broken', type: 'module' }),
  );
  await writeFile(
    join(root, 'broken/index.js'),
    'export default {activate(){throw Error("boom")}}',
  );
  await writeFile(
    config,
    JSON.stringify({
      plugins: [{ module: './broken' }, { module: resolve('src/plugins/modified-star') }],
    }),
  );
  const recovered = run();
  assert.equal(recovered.status, 0);
  assert.equal(recovered.stderr, 'error: plugin failed to activate: broken (boom)\n');
  assert.match(recovered.stdout, /g#x \*\n/);
});

test('Decorators follow registration order, stay neutral on dir and stats, isolate sessions', async () => {
  const a = await Host.with('box', 'box-tag', 'modified-star', 'dir', 'stats');
  const b = await Host.with('modified-star', 'box', 'box-tag');
  for (const h of [a, b]) {
    await h.run('init');
    await h.run('create box n 0 0 5 6 test');
  }
  const before = await a.run('tree');
  assert.match(before, /g#n \(box\) \*/);
  assert.match(await b.run('tree'), /g#n \* \(box\)/);
  await b.run('undo');
  await a.run('dir');
  assert.equal(await a.run('stats'), 'rect: 1  text: 1  (total 2, containers 1)');
  assert.equal(await a.run('tree'), before);
  await a.run('undo');
  assert.equal(await a.run('tree'), 'svg (800x600)');
});

test('Contract violations do not replace the live document', async () => {
  const h = await Host.with();
  await h.run('init');
  await h.run('create g x');
  const before = h.session.revision;
  h.model.registry.shapes.set('wrong', {
    name: 'wrong',
    syntax: 'wrong',
    create: () => new Group('fake'),
    restore: () => new Group('fake'),
  });
  h.decorators.push({ prepare: () => () => '\n' });
  assert.equal(await h.run('create wrong y'), 'error: invalid shape: wrong');
  assert.equal(await h.run('tree'), 'error: invalid tree tag');
  assert.equal(h.session.revision, before);
  assert.equal(h.session.document.count, 1);
  await h.run('undo');
  assert.equal(h.session.document.count, 0);
});
