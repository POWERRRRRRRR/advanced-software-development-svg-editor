import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, rm, writeFile, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const run = (cwd: string, script: string, args: string[] = [], input = '') =>
  spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), resolve(script), ...args], {
    cwd,
    input,
    encoding: 'utf8',
    timeout: 20000,
  });

test('Portable JS package: install outside the repository, configure, query and disable', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'svg-external-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cwd = join(root, 'elsewhere');
  await mkdir(cwd);
  await cp('examples/titles', join(root, 'external-package'), { recursive: true });
  const config = join(root, 'custom.json');
  const install = (enabled: boolean) =>
    writeFile(
      config,
      JSON.stringify({
        plugins: [{ module: './external-package', options: { prefix: '> ' }, enabled }],
      }),
    );
  const invoke = (input: string) => run(cwd, 'src/bootstrap/Main.ts', ['--config', config], input);
  await install(true);
  const active = invoke(
    'help\ninit\ntitles\ncreate text a 1 2 "A B"\ncreate text b 2 3 "测试"\ntitles\nundo\ntitles\n',
  );
  assert.equal(active.status, 0, active.stderr);
  assert.match(active.stdout, /^titles$/m);
  assert.match(active.stdout, /\(no titles\)/);
  assert.match(active.stdout, /> a = "A B"\n> b = "测试"\nundo: text#b created\n> a = "A B"\n$/);
  await install(false);
  const disabled = invoke('help\ntitles\n');
  assert.equal(disabled.status, 1);
  assert.doesNotMatch(disabled.stdout, /^titles$/m);
  assert.equal(disabled.stderr, 'error: unknown command: titles\n');
});
test('Documented example runs the real CLI without leaving a file in the working directory', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'svg-demo-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const result = run(cwd, 'scripts/Walkthrough.ts');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /g#n1 \(box\) \*/);
  assert.match(result.stdout, /box#n1 label restored: "开始"\nsvg \(800x600\)\n└── g#n1 \(box\)\n/);
  assert.match(result.stdout, /rect: 1  text: 1  \(total 2, containers 1\)\n• n1-label = "开始"/);
  const report = await readFile('doc/experiments.md', 'utf8');
  const blocks = [...report.matchAll(/```text\n([\s\S]*?)```/g)].map((match) => match[1]!);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0]! + blocks[2]!, await readFile('examples/quickstart.commands', 'utf8'));
  for (const output of [blocks[1]!, blocks[3]!]) assert.ok(result.stdout.includes(output), output);
  assert.deepEqual(await readdir(cwd), []);
});

test('Comparison script checks two installations and a plain SVG without touching the caller directory', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'svg-comparison-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await writeFile(join(cwd, 'node.svg'), 'existing file');
  const result = run(cwd, 'scripts/Compare.ts');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /protected box geometry/);
  assert.match(result.stdout, /两份 SVG 均一致/);
  assert.match(result.stdout, /只少了 data-kind="box"/);
  assert.deepEqual(await readdir(cwd), ['node.svg']);
  assert.equal(await readFile(join(cwd, 'node.svg'), 'utf8'), 'existing file');
});
