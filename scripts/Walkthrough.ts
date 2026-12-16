import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

class Walkthrough {
  static run(): void {
    const projectFile = (path: string) => fileURLToPath(new URL('../' + path, import.meta.url));
    const input = readFileSync(projectFile('examples/quickstart.commands'), 'utf8');
    const cwd = mkdtempSync(join(tmpdir(), 'svg-quickstart-'));
    try {
      console.log('演示在临时目录运行。结束后自动清理。\n' + input);
      const result = spawnSync(
        process.execPath,
        [
          '--import',
          import.meta.resolve('tsx'),
          projectFile('src/bootstrap/Main.ts'),
          '--config',
          projectFile('examples/demo.config.json'),
        ],
        { cwd, input, stdio: ['pipe', 'inherit', 'inherit'] },
      );
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }
}

Walkthrough.run();
