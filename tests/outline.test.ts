import assert from 'node:assert/strict';
import test from 'node:test';
import { Outline } from '../vscode/src/Outline.js';

test('Explorer: SVG files only, never directories', () => {
  assert.equal(Outline.badge('/a.svg', true), '[]');
  assert.equal(Outline.badge('/a.svg', false), undefined);
  assert.equal(Outline.badge('/a.svg.txt', true), undefined);
});
test('Outline: hierarchy, exact offsets, edits and malformed markup recovery', () => {
  const xml =
    '<svg>\r\n<!--😀<g/>--><g id="a"><rect\n id="x&amp;y"/><text><![CDATA[<i>]]></text></g></svg>';
  const [root] = Outline.parse(xml);
  const group = root!.children[0]!;
  assert.equal(root!.name, 'svg');
  assert.equal(group.name, 'g#a');
  assert.deepEqual(
    group.children.map((c) => c.name),
    ['rect#x&y', 'text'],
  );
  const rect = group.children[0]!;
  assert.equal(xml.slice(rect.start, rect.tokenEnd), 'rect');
  assert.equal(xml.slice(rect.start - 1, rect.end), '<rect\n id="x&amp;y"/>');
  assert.equal(root!.end, xml.length);
  for (const invalid of ['<svg><g>', '<svg><g></svg>', '<svg a="1" a="2"/>'])
    assert.deepEqual(Outline.parse(invalid), []);
  assert.equal(Outline.parse(xml.replace('id="a"', 'id="b"'))[0]?.children[0]?.name, 'g#b');
});
