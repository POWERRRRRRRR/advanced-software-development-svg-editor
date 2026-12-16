import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Host } from './Host.js';
import type { AttributeHandler } from '../src/application/Public.js';

const box = async () => {
  const h = await Host.with('box');
  await h.run('init');
  assert.equal(
    await h.run('create box n 120 100 160 60 "开始"'),
    'box#n created (g#n + rect#n-rect + text#n-label)',
  );
  return h;
};

test('box only: nested composite, protected membership, whole move/scale/delete, roundtrip and fallback', async () => {
  const h = await box();
  for (const cmd of [
    'create g p',
    'addto p n',
    'create box a 1 2 30 40 "嵌套" in n',
    'move n 2 5',
    'scale n 2',
  ])
    assert.doesNotMatch(await h.run(cmd), /^error:/);
  const doc = h.session.document;
  assert.equal(doc.find('n-label').attributes.x, '284');
  assert.equal(doc.find('a-rect').attributes.y, '14');
  const xml = h.codec.encode(doc);
  assert.match(xml, /data-kind="box"/);
  assert.equal(h.codec.encode(h.codec.decode(xml).document), xml);
  const bare = await Host.with();
  const plain = bare.codec.decode(xml).document;
  assert.equal(plain.find('a').kind, 'g');
  assert.equal(plain.count, 7);
  assert.doesNotMatch(bare.codec.encode(plain), /data-kind/);
  for (const cmd of [
    'ungroup n',
    'delete n-label',
    'addto p n-rect',
    'group t n-label',
    'addto a n',
  ]) {
    assert.match(await h.run(cmd), /^error:/);
    assert.equal(h.codec.encode(h.session.document), xml);
  }
  await h.run('delete n');
  assert.equal(h.session.document.count, 1);
  await h.run('undo');
  assert.equal(h.codec.encode(h.session.document), xml);
});
test('box: entire subtree id check, fill and label are independent undo units', async () => {
  const h = await box();
  for (const id of ['b-label', 'c-rect']) {
    await h.run('create g ' + id);
    const before = h.codec.encode(h.session.document);
    assert.match(await h.run('create box ' + id[0] + ' 1 2 3 4 foo'), /^error: id already exists/);
    assert.equal(h.codec.encode(h.session.document), before);
  }
  const rect = () => h.session.document.find('n-rect').attributes.fill;
  const label = () => h.session.document.find('n-label').text;
  await h.run('set n fill #f5a623');
  assert.equal(rect(), '#f5a623');
  await h.run('undo');
  assert.equal(rect(), '#4a90d9');
  await h.run('redo');
  assert.equal(rect(), '#f5a623');
  await h.run('set n label "处理数据 v2"');
  assert.equal(label(), '处理数据 v2');
  await h.run('undo');
  assert.equal(label(), '开始');
  assert.equal(rect(), '#f5a623');
  await h.run('redo');
  assert.equal(label(), '处理数据 v2');
  assert.equal(await h.run('set n-rect label bad'), 'error: unknown attribute: label');
  await h.run('set n-rect fill red');
  assert.equal(rect(), 'red');
});
test('box: attribute conflict, partial failure preserves both history stacks, successful multi-part edit', async () => {
  const h = await box();
  await h.run('create g p');
  await h.run('undo');
  const before = h.codec.encode(h.session.document),
    rev = h.session.revision;
  const handler: AttributeHandler = {
    handles: (_s, a) => ['fill', 'stroke', 'pair'].includes(a),
    apply(s, a) {
      s.children[0]!.set('fill', 'orange');
      if (a === 'stroke') throw Error('partial');
      s.children[1]!.set('text', 'pair');
      return { summary: 'both' };
    },
  };
  h.model.registry.attributes.set('extra', handler);
  assert.equal(await h.run('set n fill green'), 'error: ambiguous attribute: fill');
  assert.equal(await h.run('set n stroke red'), 'error: partial');
  assert.equal(h.codec.encode(h.session.document), before);
  assert.equal(h.session.revision, rev);
  await h.run('redo');
  assert.ok(h.session.document.has('p'));
  await h.run('undo');
  await h.run('undo');
  assert.equal(h.session.document.count, 0);
  await h.run('redo');
  assert.equal(await h.run('set n pair yes'), 'both');
  const after = h.codec.encode(h.session.document);
  assert.match(after, /orange/);
  assert.match(after, />pair</);
  await h.run('undo');
  assert.equal(h.codec.encode(h.session.document), before);
  await h.run('redo');
  assert.equal(h.codec.encode(h.session.document), after);
});
test('box: malformed or duplicate parts reject read without losing binding or redo', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'box-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const h = await box();
  const path = join(dir, 'ok.svg').replaceAll('\\', '/');
  await h.run('save "' + path + '"');
  await h.run('set n label new');
  await h.run('undo');
  const before = h.codec.encode(h.session.document);
  const bad = join(dir, 'bad.svg').replaceAll('\\', '/');
  for (const data of [
    '',
    '<circle id="x-rect"/><text id="x-label"/>',
    '<rect id="x-rect"/><text id="x-rect"/>',
  ]) {
    await writeFile(bad, '<svg><g id="x" data-kind="box">' + data + '</g></svg>');
    assert.match(await h.run('read "' + bad + '"'), /invalid box part|id already exists/);
    assert.equal(h.session.path, path);
    assert.equal(h.codec.encode(h.session.document), before);
  }
  await h.run('redo');
  assert.equal(h.session.document.find('n-label').text, 'new');
});

test('box geometry: reject detached labels and direct size edits without losing history', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'box-layout-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'saved.svg').replaceAll('\\', '/');
  const h = await box();
  for (const cmd of [
    'create g p',
    'addto p n',
    'move p 10 20',
    'scale p 2',
    'save "' + file + '"',
    'read "' + file + '"',
    'move n 1 1',
    'set n label new',
    'undo',
  ])
    assert.doesNotMatch(await h.run(cmd), /^error:/);
  const before = h.codec.encode(h.session.document);
  const revision = h.session.revision;
  for (const cmd of [
    'move n-label 1000 0',
    'move n-rect 0 5',
    'scale n-label 2',
    'scale n-rect 2',
    'set n-label x 999',
    'set n-rect width 1',
  ]) {
    assert.equal(await h.run(cmd), 'error: protected box geometry: edit box#n as a whole');
    assert.equal(h.codec.encode(h.session.document), before);
    assert.equal(h.session.revision, revision);
    assert.equal(h.session.path, file);
  }
  await h.run('redo');
  assert.equal(h.session.document.find('n-label').text, 'new');
  await h.run('undo');
  await h.run('undo');
  assert.equal(h.session.document.find('n-label').attributes.x, '300');
  assert.doesNotMatch(await h.run('set n-rect fill green'), /^error:/);
  assert.doesNotMatch(await h.run('create circle extra 1 2 3 in n'), /^error:/);
  assert.doesNotMatch(await h.run('move extra 1 2'), /^error:/);
});
