import type { PluginLoader } from './PluginLoader.js';
import stats from '../plugins/stats/index.js';
export class CodePlugins {
  static async install(loader: PluginLoader, base: string): Promise<void> {
    await loader.load(base, { module: './src/plugins/stats' }, stats);
  }
}
