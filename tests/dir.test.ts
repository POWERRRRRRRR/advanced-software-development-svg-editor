import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { DirCommand } from '../src/plugins/dir/DirCommand.js';
import { Host } from './Host.js';

test('dir adapter substitute: hidden entries, stable ordering, empty, failure, history', async () => {
  const entries = ['z', 'd2', '.h', 'd1', 'a', '.', '..'].map((name) => ({
    name,
    directory: name.startsWith('d'),
  }));
  const fake = { cwd: () => '/here', list: async () => entries };
  const cmd = new DirCommand([], fake);
  const expected = ['[DIR]  d1', '[DIR]  d2', '[FILE]  .h', '[FILE]  a', '[FILE]  z'];
  assert.deepEqual(await cmd.execute(), expected);
  entries.reverse();
  assert.deepEqual(await cmd.execute(), expected);
  entries.length = 0;
  assert.deepEqual(await cmd.execute(), ['(empty directory)']);
  const h = await Host.with();
  h.model.registry.commands.set('dir', {
    syntax: 'dir',
    create: (args) =>
      new DirCommand(args, {
        ...fake,
        list: async () => {
          throw Error('denied');
        },
      }),
  });
  for (const line of ['init', 'create g g1', 'create g g2', 'undo']) await h.run(line);
  const before = h.codec.encode(h.session.document),
    revision = h.session.revision;
  assert.equal(await h.run('dir'), 'error: cannot read directory: /here');
  assert.equal(h.codec.encode(h.session.document), before);
  assert.equal(h.session.revision, revision);
  await h.run('redo');
  assert.equal(h.session.document.count, 2);
  await h.run('undo');
  await h.run('undo');
  assert.equal(h.session.document.count, 0);
});

test('dir only: real fixed cwd, before init, IO elsewhere, undo and redo', async (t) => {
  const old = process.cwd();
  const temp = await mkdtemp(join(tmpdir(), 'svg-dir-'));
  const cwd = join(temp, 'work');
  t.after(async () => {
    process.chdir(old);
    await rm(temp, { recursive: true, force: true });
  });
  const h = await Host.with('dir');
  assert.match(await h.run('help'), /^dir$/m);
  assert.equal(await h.run('stats'), 'error: unknown command: stats');
  await mkdir(cwd);
  process.chdir(cwd);
  assert.equal(await h.run('dir'), '(empty directory)');
  await mkdir('docs');
  await mkdir('plugins');
  await writeFile('.env', '');
  await writeFile('a.svg', '');
  const expected = '[DIR]  docs\n[DIR]  plugins\n[FILE]  .env\n[FILE]  a.svg';
  assert.equal(await h.run('dir'), expected);
  assert.match(await h.run('dir .'), /^error:/);
  for (const line of [
    'init',
    'save ../away.svg',
    'read ../away.svg',
    'create g x',
    'create g y',
    'undo',
  ])
    assert.doesNotMatch(await h.run(line), /^error:/);
  const before = h.codec.encode(h.session.document),
    revision = h.session.revision;
  assert.equal(await h.run('dir'), expected);
  assert.equal(process.cwd(), cwd);
  assert.equal(h.session.path, '../away.svg');
  assert.equal(h.session.revision, revision);
  assert.equal(h.codec.encode(h.session.document), before);
  await h.run('redo');
  assert.equal(h.session.document.count, 2);
  await h.run('dir');
  await h.run('undo');
  assert.equal(h.session.document.count, 1);
});
