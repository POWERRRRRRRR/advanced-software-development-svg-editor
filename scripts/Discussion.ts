import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = (file: string) => fileURLToPath(new URL('../' + file, import.meta.url));
const cwd = mkdtempSync(join(tmpdir(), 'svg-discussion-'));
const read = (file: string) => readFileSync(join(cwd, file), 'utf8');

function run(options: string[], commands: string[], expectedError = '') {
  const result = spawnSync(
    process.execPath,
    ['--import', import.meta.resolve('tsx'), project('src/bootstrap/Main.ts'), ...options],
    {
      cwd,
      input: commands.join('\n') + '\n',
      encoding: 'utf8',
      timeout: 15000,
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, expectedError ? 1 : 0, result.stderr);
  assert.equal(result.stderr, expectedError);
  return result.stdout;
}

try {
  const commands = [
    'init',
    'create box n1 120 100 160 60 "开始"',
    'save node.svg',
    'set n1 label "准备发布"',
    'move n1-label 1000 0',
    'tree',
    'undo',
    'tree',
    'redo',
    'save updated.svg',
  ];
  const expected = 'error: protected box geometry: edit box#n1 as a whole\n';
  console.log('1. 单独移动标题失败后，一次撤销会撤销哪一步？\n' + commands.join('\n'));
  const compare = (args: string[]) => {
    const stdout = run(args, commands, expected);
    return { stdout, original: read('node.svg'), updated: read('updated.svg') };
  };
  const a = compare(['--code']);
  assert.equal(a.updated, a.original.replace('>开始<', '>准备发布<'));
  assert.match(a.updated, /data-kind="box"/);
  const trees = a.stdout.match(/^svg \(800x600\)[^\n]*\n(?:[^\n]+\n){3}/gm);
  assert.ok(trees && trees.length === 2, 'expected a tree before and after undo');
  assert.match(trees[0]!, /g#n1 \(box\) \*\n/);
  assert.match(trees[0]!, /text#n1-label \(140,135\) "准备发布" \*\n/);
  assert.doesNotMatch(trees[1]!, /\*/);
  assert.match(trees[1]!, /"开始"/);
  console.log(
    '\n编辑器按预期拒绝了这条命令\n' +
      expected +
      '\n撤销前\n' +
      trees[0] +
      '\n一次撤销后\n' +
      trees[1],
  );
  for (const file of ['node.svg', 'updated.svg']) rmSync(join(cwd, file));
  const b = compare(['--config', project('plugins.config.json')]);
  assert.deepEqual(a, b);
  console.log(
    '2. 换成配置文件加载插件，结果会变吗？\n两次运行的标准输出、错误输出、退出码和两份 SVG 均一致。\n',
  );
  const reopen = ['read updated.svg', 'tree', 'save copy.svg'];
  const active = run(['--code'], reopen);
  assert.match(active, /g#n1 \(box\)/);
  assert.equal(read('copy.svg'), b.updated);
  rmSync(join(cwd, 'copy.svg'));
  const bare = run(['--builtin'], reopen);
  assert.doesNotMatch(bare, /\(box\)/);
  assert.equal(read('copy.svg'), b.updated.replace(' data-kind="box"', ''));
  console.log(
    '3. 不加载插件，用同一份文件另存会怎样？\n' +
      bare +
      '矩形和文字仍在。与原文件相比，副本只少了 data-kind="box"。',
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
