import type { PluginLoader } from './PluginLoader.js';
export class CodePlugins {
  static async install(loader: PluginLoader, base: string): Promise<void> {
    await loader.load(
      base,
      { module: './src/plugins/stats' },
      async () => (await import('../plugins/stats/index.js')).default,
    );
    await loader.load(
      base,
      { module: './src/plugins/dir' },
      async () => (await import('../plugins/dir/index.js')).default,
    );
    await loader.load(
      base,
      { module: './src/plugins/box' },
      async () => (await import('../plugins/box/index.js')).default,
    );
    await loader.load(
      base,
      { module: './src/plugins/box-tag' },
      async () => (await import('../plugins/box-tag/index.js')).default,
    );
    await loader.load(
      base,
      { module: './src/plugins/modified-star' },
      async () => (await import('../plugins/modified-star/index.js')).default,
    );
  }
}
