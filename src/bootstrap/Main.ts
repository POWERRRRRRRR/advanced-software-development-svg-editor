import { fileURLToPath } from 'node:url';
import { Builtins } from './Builtins.js';
import { PluginLoader } from './PluginLoader.js';
import { SvgCodec } from '../adapters/svg/SvgCodec.js';
import { CliController } from '../adapters/cli/CliController.js';
import { Repl } from '../adapters/cli/Repl.js';
import { TreePresenter } from '../adapters/cli/TreePresenter.js';
import { FileDocumentRepository } from '../adapters/files/FileDocumentRepository.js';
import { EditorSession } from '../application/EditorSession.js';
import { PreviewServer } from '../adapters/preview/PreviewServer.js';
import { Version } from './Version.js';

export class Main {
  static async run(): Promise<number> {
    const args = process.argv.slice(2);

    const flags = args.filter((a) => a !== '--preview');
    const mode = flags[0];
    if (
      flags.length &&
      !(flags.length === 1 && ['--builtin', '--baseline', '--code'].includes(mode!)) &&
      !(mode === '--config' && flags.length === 2)
    )
      throw new Error('usage: [--preview] [--code | --config file | --builtin | --baseline]');
    const builtins = new Builtins(mode === '--baseline');
    const loader = new PluginLoader(builtins.registry, (line) => process.stderr.write(line + '\n'));
    const base = fileURLToPath(new URL('../../plugins.config.json', import.meta.url));
    if (mode === '--code')
      await (await import('./CodePlugins.js')).CodePlugins.install(loader, base);
    else if (!mode || mode === '--config') await loader.config(flags[1] ?? base);
    const codec = new SvgCodec(builtins.factory);
    const session = new EditorSession(
      new FileDocumentRepository(codec),
      new TreePresenter([...builtins.registry.decorators.values()]),
    );
    const repl = new Repl(
      new CliController(session, builtins.commands),
      process.stdin,
      process.stdout,
      process.stderr,
      Boolean(process.stdin.isTTY && process.stdout.isTTY),
      mode === '--baseline' ? '0.1.0' : Version.value,
    );
    const preview = args.includes('--preview') ? new PreviewServer(session, codec) : undefined;
    try {
      if (preview) {
        const url = await preview.start();
        process.stdout.write(`浏览器实时预览（无需 save）：${url}\n`);
      }
      return await repl.run();
    } finally {
      await preview?.close();
    }
  }
}

process.exitCode = await Main.run().catch((error: unknown) => {
  process.stderr.write(
    `error: ${error instanceof Error ? error.message.replace(/[\r\n]/g, ' ') : 'unexpected failure'}\n`,
  );
  return 1;
});
