import type { TreeDecorator } from '../src/application/Public.js';
import { fileURLToPath } from 'node:url';
import { Builtins } from '../src/bootstrap/Builtins.js';
import { PluginLoader } from '../src/bootstrap/PluginLoader.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { TreePresenter } from '../src/adapters/cli/TreePresenter.js';
import { FileDocumentRepository } from '../src/adapters/files/FileDocumentRepository.js';
import { SvgCodec } from '../src/adapters/svg/SvgCodec.js';
import { CliController } from '../src/adapters/cli/CliController.js';

export class Host {
  readonly model = new Builtins();
  readonly codec = new SvgCodec(this.model.factory);
  readonly errors: string[] = [];
  readonly loader = new PluginLoader(this.model.registry, (line) => this.errors.push(line));
  readonly decorators: TreeDecorator[] = [];
  readonly presenter = new TreePresenter(this.decorators);
  readonly session = new EditorSession(new FileDocumentRepository(this.codec), this.presenter);
  readonly cli = new CliController(this.session, this.model.commands);
  static async with(...plugins: string[]) {
    const host = new Host();
    for (const name of plugins)
      await host.loader.load(fileURLToPath(new URL('../plugins.config.json', import.meta.url)), {
        module: './src/plugins/' + name,
      });
    if (host.errors.length) throw Error(host.errors.join(', '));
    host.decorators.push(...host.model.registry.decorators.values());
    return host;
  }
  async run(line: string) {
    const result = await this.cli.execute(line);
    return result.lines.join('\n');
  }
}
