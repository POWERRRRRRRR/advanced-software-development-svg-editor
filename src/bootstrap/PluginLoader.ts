import { PluginResolver } from './PluginResolver.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Activation } from './Activation.js';
import type { Registry, Plugin } from '../application/Extensions.js';

interface Entry {
  module: string;
  enabled?: boolean;
  options?: Record<string, unknown>;
}
export class PluginLoader {
  readonly #resolver = new PluginResolver();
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
    for (const entry of entries) await this.load(path, entry);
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
  async load(config: string, entry: Entry, provided?: () => Promise<Plugin>): Promise<void> {
    const id = entry.module;
    let name = id;
    try {
      if (entry.enabled === false) return;
      const location = this.#resolver.resolve(config, id);
      if (!location || (!provided && !existsSync(location.file))) {
        this.report('error: plugin not found: ' + id);
        return;
      }
      const { manifest } = location;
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
