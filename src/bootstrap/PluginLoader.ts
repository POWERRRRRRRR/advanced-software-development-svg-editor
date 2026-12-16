import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Activation, type Manifest } from './Activation.js';
import type { Registry, Plugin } from '../application/Extensions.js';

interface Entry {
  module: string;
  enabled?: boolean;
  options?: Record<string, unknown>;
}
type Package = Manifest & { main?: string; source?: string };
export class PluginLoader {
  readonly activation: Activation;
  constructor(
    registry: Registry,
    private readonly report: (line: string) => void,
  ) {
    this.activation = new Activation(registry, report);
  }
  async config(file: string): Promise<void> {
    let entries: Entry[];
    const path = resolve(file);
    try {
      const data = JSON.parse(readFileSync(path, 'utf8'));
      if (
        !this.record(data) ||
        !Array.isArray(data.plugins) ||
        !data.plugins.every((e) => this.valid(e))
      )
        throw new Error();
      entries = data.plugins;
    } catch {
      this.report('error: invalid plugin config');
      return;
    }
    for (const entry of entries) if (entry.enabled !== false) await this.load(path, entry);
  }
  private record(input: unknown): input is Record<string, unknown> {
    return input !== null && typeof input === 'object' && !Array.isArray(input);
  }
  private valid(entry: unknown): entry is Entry {
    return (
      this.record(entry) &&
      typeof entry.module === 'string' &&
      !!entry.module.trim() &&
      (entry.enabled === undefined || typeof entry.enabled === 'boolean') &&
      (entry.options === undefined || this.record(entry.options))
    );
  }
  private locate(config: string, id: string): { file: string; metadata: string } | undefined {
    if (id.startsWith('.') || isAbsolute(id)) {
      const full = resolve(dirname(config), id);
      if (!existsSync(full)) return;
      if (statSync(full).isDirectory()) {
        const metadata = join(full, 'package.json');
        const pkg: Package = existsSync(metadata) ? JSON.parse(readFileSync(metadata, 'utf8')) : {};
        const main =
          import.meta.url.endsWith('.ts') && pkg.source ? pkg.source : (pkg.main ?? 'index.js');
        return { file: resolve(full, main), metadata };
      }
      return { file: full, metadata: join(dirname(full), 'package.json') };
    }
    const require = createRequire(config);
    let file: string;
    try {
      file = require.resolve(id);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'MODULE_NOT_FOUND') return;
      throw e;
    }
    let dir = dirname(file);
    while (!existsSync(join(dir, 'package.json')) && dirname(dir) !== dir) dir = dirname(dir);
    return { file, metadata: join(dir, 'package.json') };
  }
  async load(config: string, entry: Entry, provided?: () => Promise<Plugin>): Promise<void> {
    const id = entry.module;
    let name = id;
    try {
      if (entry.enabled === false) return;
      const location = this.locate(config, id);
      if (!location || (!provided && !existsSync(location.file))) {
        this.report('error: plugin not found: ' + id);
        return;
      }
      const manifest: Manifest = existsSync(location.metadata)
        ? JSON.parse(readFileSync(location.metadata, 'utf8'))
        : { name };
      if (typeof manifest.name !== 'string' || !manifest.name.trim())
        throw new Error('invalid package name');
      name = manifest.name;
      const plugin = provided
        ? await provided()
        : (await import(pathToFileURL(location.file).href)).default;
      if (plugin === undefined) {
        this.report('error: plugin has no default export: ' + id);
        return;
      }
      await this.activation.install(manifest, plugin, entry.options);
    } catch (e) {
      this.activation.failure(name, e);
    }
  }
}
