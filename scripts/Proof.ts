import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

class Proof {
  static git(...args: string[]): string {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  }
  static run() {
    const cases = [
      ['stats', '87bdb3cf', '19888dae'],
      ['dir', 'db1961bc', 'ead96d2f'],
      ['box', 'cb6de949', 'c4533797'],
      ['box-tag', 'efd1e17f', '6bd9ae4a'],
      ['modified-star', 'a3d775b7', 'c9e88cfe'],
    ] as const;
    for (const [name, a, b] of cases) {
      const path = 'src/plugins/' + name + '/';
      assert.equal(this.git('rev-parse', a + '^'), this.git('rev-parse', b + '^'));
      assert.equal(this.git('ls-tree', '-r', a + '^', '--', path), '');
      assert.equal(this.git('diff', a, b, '--', path), '');
      for (const [commit, entry] of [
        [a, 'src/bootstrap/CodePlugins.ts'],
        [b, 'plugins.config.json'],
      ] as const) {
        this.git('merge-base', '--is-ancestor', commit, 'HEAD');
        const files = this.git('diff', '--name-only', commit + '^', commit).split('\n');
        assert.ok(
          files.includes(path + 'package.json') &&
            files.includes(path + 'index.ts') &&
            files.includes(entry),
        );
        for (const f of files) {
          const allowed = [entry, 'tests/' + name + '.test.ts', 'doc/engineering/phase2.md'];
          if (name === 'stats') allowed.push('tests/Host.ts');
          assert.ok(f.startsWith(path) || allowed.includes(f), commit + ' unexpected change ' + f);
        }
      }
      console.log(
        name + ' ' + a + ' / ' + b + ' · identical new package, zero existing core/plugin edits',
      );
    }
  }
}
Proof.run();
