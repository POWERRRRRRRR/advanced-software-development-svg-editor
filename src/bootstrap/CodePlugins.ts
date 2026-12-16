import type { PluginLoader } from './PluginLoader.js';
import stats from '../plugins/stats/index.js';
import dir from '../plugins/dir/index.js';
import box from '../plugins/box/index.js';
import box_tag from '../plugins/box-tag/index.js';
import modified_star from '../plugins/modified-star/index.js';
export class CodePlugins {
  static async install(loader: PluginLoader, base: string): Promise<void> {
    await loader.load(base, { module: './src/plugins/stats' }, stats);
    await loader.load(base, { module: './src/plugins/dir' }, dir);
    await loader.load(base, { module: './src/plugins/box' }, box);
    await loader.load(base, { module: './src/plugins/box-tag' }, box_tag);
    await loader.load(base, { module: './src/plugins/modified-star' }, modified_star);
  }
}
