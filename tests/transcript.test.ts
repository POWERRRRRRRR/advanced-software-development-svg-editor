import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, copyFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

for (const [key, file, status] of [
  ['base', 'demo.svg', 1],
  ['flow', 'flowchart.svg', 0],
] as const) {
  test('final replay: ' + key + ' byte equality including SVG and diagnostics', async (t) => {
    const cwd = await mkdtemp(join(tmpdir(), 'phase-one-'));
    t.after(() => rm(cwd, { recursive: true, force: true }));
    if (key === 'base') await copyFile('examples/other.svg', join(cwd, 'other.svg'));
    const fixture = (ext: string) => readFile('doc/transcript/' + key + '.' + ext);
    const result = spawnSync(
      process.execPath,
      ['--import', import.meta.resolve('tsx'), resolve('src/bootstrap/Main.ts'), '--baseline'],
      { cwd, input: await fixture('txt') },
    );
    assert.equal(result.status, status);
    assert.deepEqual(result.stdout, await fixture('stdout'));
    assert.deepEqual(result.stderr, status ? await fixture('stderr') : Buffer.alloc(0));
    assert.deepEqual(await readFile(join(cwd, file)), await fixture(file));
  });
}
