import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

class Replay {
  readonly cwd = mkdtempSync(join(tmpdir(), 'svg-fixed-'));
  constructor(
    private readonly key: string,
    private readonly output?: string,
  ) {}
  run(args: string[]) {
    const input = readFileSync('doc/transcript/' + this.key + '.txt');
    assert.doesNotMatch(input.toString(), /^svg>/m);
    const result = spawnSync(process.execPath, [resolve('dist/bootstrap/Main.js'), ...args], {
      cwd: this.cwd,
      input,
      timeout: 15000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, this.key === 'base' ? 1 : 0, result.stderr.toString());
    const bytes = this.output ? readFileSync(join(this.cwd, this.output)) : Buffer.alloc(0);
    return { stdout: result.stdout, stderr: result.stderr, bytes };
  }
  verify() {
    try {
      if (this.key === 'base') copyFileSync('examples/other.svg', join(this.cwd, 'other.svg'));
      if (this.key === 'commands') {
        for (const dir of ['plugins', 'docs']) mkdirSync(join(this.cwd, dir));
        for (const file of ['a.svg', '.hidden']) writeFileSync(join(this.cwd, file), '');
      }
      const before = readdirSync(this.cwd);
      const code = this.run(['--code']);
      if (this.output) rmSync(join(this.cwd, this.output));
      assert.deepEqual(readdirSync(this.cwd), before);
      const config = this.run(['--config', resolve('plugins.config.json')]);
      assert.deepEqual(config, code);
      const prefix = 'doc/transcript/' + this.key;
      assert.deepEqual(code.stdout, readFileSync(prefix + '.active.stdout'));
      assert.deepEqual(
        code.stderr,
        this.key === 'base' ? readFileSync(prefix + '.stderr') : Buffer.alloc(0),
      );
      if (this.output) assert.deepEqual(code.bytes, readFileSync(prefix + '.' + this.output));
      if (this.key === 'base' || this.key === 'flow') {
        rmSync(join(this.cwd, this.output!));
        const baseline = this.run(['--baseline']);
        assert.deepEqual(baseline, { ...code, stdout: readFileSync(prefix + '.stdout') });
      }
      if (this.key === 'commands') {
        assert.deepEqual(readdirSync(this.cwd), before);
        assert.match(
          code.stdout.toString(),
          /rect: 3  text: 2  circle: 1  \(total 6, containers 2\)/,
        );
      }
      if (this.key === 'box') {
        assert.match(code.stdout.toString(), /g#n2 \(box\) \*/);
        rmSync(join(this.cwd, this.output!));
        const clean = this.run(['--config', resolve('examples/box.config.json')]);
        assert.deepEqual(clean.bytes, code.bytes);
        assert.doesNotMatch(clean.stdout.toString(), / \*$/m);
        assert.match(clean.stdout.toString(), /g#n2 \(box\)/);
      }
      console.log(
        this.key +
          ' OK · stdout ' +
          code.stdout.length +
          ' B · stderr ' +
          code.stderr.length +
          ' B · SVG ' +
          code.bytes.length +
          ' B',
      );
    } finally {
      rmSync(this.cwd, { recursive: true, force: true });
    }
  }
}
new Replay('base', 'demo.svg').verify();
new Replay('flow', 'flowchart.svg').verify();
new Replay('box', 'flowchart-box.svg').verify();
new Replay('commands').verify();
