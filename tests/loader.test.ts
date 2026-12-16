import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Builtins } from '../src/bootstrap/Builtins.js';
import { PluginLoader } from '../src/bootstrap/PluginLoader.js';

test('Loader: ordered config, dependency vs missing entry, no partial installs, package and options', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'svg plug '));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'plugins.json');
  const setup = async (name: string, code: string, names: string[] = []) => {
    const dir = join(root, name);
    await mkdir(dir, { recursive: true });
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ name, main: 'index.mjs', type: 'module', contributes: { commands: names } }),
    );
    await writeFile(join(dir, 'index.mjs'), code);
  };
  const body = (code: string) =>
    'export default {async activate(c,o){const add=k=>c.register("commands",k,{syntax:k,create:()=>({execute:async()=>[o.value]})});' +
    code +
    '}}';
  await setup('empty', 'export const x=1');
  await setup('bad', body('add("leak")'), ['other']);
  await setup('fail', body('add("leak");await Promise.resolve(); throw Error("boom")'));
  await setup('conflict', body('add("leak");add("init")'));
  await setup('twice', body('add("leak");add("leak")'));
  await setup('eval', 'throw Error("module exception")');
  await setup('dep', 'import "./gone.mjs"');
  await setup('node_modules/good', body('add("ok")'), ['ok']);
  await setup('last', body('add("last")'), ['last']);
  const editor = new Builtins();
  const errors: string[] = [];
  const loader = new PluginLoader(editor.registry, (s) => errors.push(s));
  for (const input of [
    '{',
    '[]',
    '{"plugins":[{"module":"./last"},{"module":"x","enabled":0}]}',
    '{"plugins":[{"module":"x","options":[]}]}',
  ]) {
    await writeFile(file, input);
    await loader.config(file);
    assert.deepEqual(errors.splice(0), ['error: invalid plugin config']);
    assert.ok(!editor.registry.commands.has('last'));
  }
  await writeFile(
    file,
    JSON.stringify({
      plugins: [
        { module: './missing', enabled: false },
        { module: 'good', options: { value: 17 } },
        ...['missing', 'empty', 'bad', 'fail', 'conflict', 'twice', 'eval', 'dep', 'last'].map(
          (n) => ({ module: './' + n }),
        ),
      ],
    }),
  );
  await loader.config(file);
  assert.deepEqual(errors.slice(0, 7), [
    'error: plugin not found: ./missing',
    'error: plugin has no default export: ./empty',
    'error: plugin manifest mismatch: bad (declared: commands/other, registered: commands/leak)',
    'error: plugin failed to activate: fail (boom)',
    'error: duplicate registration: commands/init',
    'error: duplicate registration: commands/leak',
    'error: plugin failed to activate: eval (module exception)',
  ]);
  assert.equal(errors.length, 8);
  assert.match(errors[7]!, /^error: plugin failed to activate: dep \(.+gone/);
  assert.equal(editor.registry.commands.has('leak'), false);
  assert.deepEqual([...editor.registry.commands.keys()].slice(-2), ['ok', 'last']);
  assert.deepEqual(await editor.commands.create('ok', []).execute({} as never), [17]);
});

test('Direct activation rejects incorrect categories and malformed contracts atomically', async () => {
  const editor = new Builtins();
  const errors: string[] = [];
  const { activation } = new PluginLoader(editor.registry, (s) => errors.push(s));
  await activation.install(
    { name: 'wrong', contributes: { commands: ['tag'] } },
    {
      activate(c) {
        c.register('decorators', 'tag', { prepare: () => () => '' });
      },
    },
  );
  await activation.install(
    { name: 'bad' },
    {
      activate(c) {
        c.register('attributes', 'bad', {} as never);
      },
    },
  );
  assert.deepEqual(errors, [
    'error: plugin manifest mismatch: wrong (declared: commands/tag, registered: decorators/tag)',
    'error: plugin failed to activate: bad (invalid registration: attributes/bad)',
  ]);
  assert.equal(editor.registry.decorators.size + editor.registry.attributes.size, 0);
});

test('Code entry: skip disabled imports and contain evaluation exceptions', async () => {
  const editor = new Builtins();
  const errors: string[] = [];
  const loader = new PluginLoader(editor.registry, (s) => errors.push(s));
  const file = process.cwd() + '/plugins.config.json';
  const fail = async () => {
    throw Error('broken import');
  };
  await loader.load(file, { module: './src/plugins/stats', enabled: false }, fail);
  await loader.load(file, { module: './src/plugins/stats' }, fail);
  await loader.load(file, { module: './src/plugins/dir' });
  assert.deepEqual(errors, ['error: plugin failed to activate: @svgframe/stats (broken import)']);
  assert.ok(editor.registry.commands.has('dir'));
  assert.ok(!editor.registry.commands.has('stats'));
});

test('A plugin catching a contract error cannot publish its earlier valid entries', async () => {
  const editor = new Builtins();
  const errors: string[] = [];
  const loader = new PluginLoader(editor.registry, (line) => errors.push(line));
  await loader.activation.install(
    { name: 'caught', contributes: { decorators: ['first'] } },
    {
      activate(c) {
        c.register('decorators', 'first', { prepare: () => () => '' });
        assert.throws(() => c.register('commands', 'broken', {} as never), /invalid registration/);
      },
    },
  );
  assert.deepEqual(errors, [
    'error: plugin failed to activate: caught (invalid registration: commands/broken)',
  ]);
  assert.equal(editor.registry.decorators.size, 0);
});
