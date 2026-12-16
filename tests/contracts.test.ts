import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Group, type Shape } from '../src/application/Public.js';
import { SvgDocument } from '../src/domain/SvgDocument.js';
import { Host } from './Host.js';

async function editor() {
  const h = await Host.with('modified-star');
  await h.run('init');
  await h.run('create g item');
  return h;
}

test('A retained attribute target cannot modify the saved document or either history stack', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'svg-commit-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'state.svg');
  const h = await editor();
  let leaked: Shape | undefined;
  h.model.registry.attributes.set('paint', {
    handles: (_, attr) => attr === 'paint',
    apply(shape, _, color) {
      leaked = shape;
      shape.set('fill', color);
      return { summary: 'painted' };
    },
  });
  assert.equal(await h.run('set item paint blue'), 'painted');
  const before = h.session.revision;
  const blue = h.codec.encode(h.session.document);
  assert.ok(leaked);
  leaked.set('fill', 'red');
  assert.equal(h.session.revision, before);
  assert.equal(h.codec.encode(h.session.document), blue);
  await h.run('undo');
  assert.equal(h.session.document.find('item').attributes.fill, undefined);
  await h.run('redo');
  assert.equal(h.codec.encode(h.session.document), blue);
  await h.run('set item paint green');
  await h.session.save(file);
  const saved = await readFile(file, 'utf8');
  leaked.set('fill', 'red');
  assert.equal(h.codec.encode(h.session.document), saved);
  await h.run('set item fill yellow');
  await h.run('undo');
  assert.equal(h.codec.encode(h.session.document), saved);
  assert.doesNotMatch(await h.run('tree'), /\*/);
});

test('A created shape retained by its provider cannot change later undo snapshots', async () => {
  const h = await editor();
  const group = new Group('extra');
  const original = h.model.registry.shapes.get('g')!;
  h.model.registry.shapes.set('g', {
    name: 'g',
    syntax: original.syntax,
    create: () => group,
    restore: original.restore.bind(original),
  });
  assert.equal(await h.run('create g extra'), 'g#extra created');
  await h.run('set item fill yellow');
  group.set('fill', 'blue');
  await h.run('undo');
  assert.equal(h.session.document.find('extra').attributes.fill, undefined);
});

for (const invalid of ['match', 'undo'] as const) {
  test('Reject malformed attribute ' + invalid + ' without losing redo', async () => {
    const h = await editor();
    await h.run('create g next');
    await h.run('undo');
    const before = await h.run('tree');
    const revision = h.session.revision;
    h.model.registry.attributes.set('broken', {
      handles: () => (invalid === 'match' ? ('false' as unknown as boolean) : true),
      apply(shape) {
        shape.set('fill', 'red');
        return { summary: 'edited', undo: invalid === 'undo' ? (42 as unknown as string) : 'undo' };
      },
    });
    assert.equal(
      await h.run('set item fill green'),
      'error: invalid attribute ' + (invalid === 'match' ? 'match' : 'result') + ': fill',
    );
    assert.equal(h.session.revision, revision);
    assert.equal(await h.run('tree'), before);
    await h.run('redo');
    assert.ok(h.session.document.has('next'));
  });
}

test('Provider must create a shape with the SVG element it declared', async () => {
  const h = await editor();
  const original = h.model.registry.shapes.get('g')!;
  h.model.registry.shapes.set('g', {
    name: 'g',
    element: 'rect',
    syntax: original.syntax,
    create: (id) => new Group(id),
    restore: (id) => new Group(id),
  });
  assert.equal(await h.run('create g wrong'), 'error: invalid element: g');
  assert.equal(h.session.document.has('wrong'), false);
});

test('Tree rejects invalid prepare results and Unicode line separators', async () => {
  const h = await editor();
  for (const prepare of [
    () => null as unknown as () => string,
    () => () => 'one\u2028two',
    () => () => 'one\u2029two',
  ]) {
    h.decorators.push({ prepare });
    assert.equal(await h.run('tree'), 'error: invalid tree tag');
    h.decorators.pop();
  }
  assert.match(await h.run('tree'), /g#item/);
});

test('An installed provider rejects a marker on the wrong element, an absent one falls back', async () => {
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg"><rect id="r" data-kind="box" x="1" y="1" width="5" height="5"/></svg>';
  const active = await Host.with('box');
  const bare = await Host.with();
  assert.equal(bare.codec.decode(xml).document.find('r').kind, 'rect');
  assert.throws(() => active.codec.decode(xml), /invalid element: box/);
});

test('Moving a group or setting a built-in attribute only needs one draft', async (t) => {
  const h = await editor();
  const clone = t.mock.method(SvgDocument.prototype, 'clone');
  for (const line of ['move item 2 3', 'set item fill blue']) {
    const before = clone.mock.callCount();
    assert.doesNotMatch(await h.run(line), /^error:/);
    assert.equal(clone.mock.callCount() - before, 1);
  }
});
