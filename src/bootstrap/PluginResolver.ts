import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, isAbsolute } from 'node:path';
import type { Manifest } from './Activation.js';

type Package = Manifest & { main?: string; source?: string };
interface Location {
  file: string;
  manifest: Manifest;
}

export class PluginResolver {
  resolve(config: string, id: string): Location | undefined {
    if (id.startsWith('.') || isAbsolute(id)) return this.local(resolve(dirname(config), id), id);
    const file = this.packageFile(config, id);
    if (!file) return;
    let dir = dirname(file);
    while (!existsSync(join(dir, 'package.json')) && dirname(dir) !== dir) dir = dirname(dir);
    return { file, manifest: this.manifest(dir, id) };
  }
  private local(full: string, id: string): Location | undefined {
    if (!existsSync(full)) return;
    if (!statSync(full).isDirectory())
      return { file: full, manifest: this.manifest(dirname(full), id) };
    const manifest = this.manifest(full, id);
    const entry =
      import.meta.url.endsWith('.ts') && manifest.source
        ? manifest.source
        : (manifest.main ?? 'index.js');
    return { file: resolve(full, entry), manifest };
  }
  private manifest(dir: string, id: string): Package {
    const path = join(dir, 'package.json');
    const pkg: Package = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { name: id };
    if (typeof pkg?.name !== 'string' || !pkg.name.trim()) throw new Error('invalid package name');
    return pkg;
  }
  private packageFile(config: string, id: string): string | undefined {
    try {
      return createRequire(resolve(config)).resolve(id);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'MODULE_NOT_FOUND') return;
      throw e;
    }
  }
}
