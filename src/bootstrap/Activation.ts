import type { Registry, Plugin, Category } from '../application/Extensions.js';
import { RegistrationBatch } from './RegistrationBatch.js';

export interface Manifest {
  name: string;
  contributes?: Partial<Record<Category, string[]>>;
}
export class Activation {
  constructor(
    private readonly registry: Registry,
    private readonly report: (line: string) => void,
  ) {}

  async install(
    manifest: Manifest,
    plugin: Plugin,
    options: Readonly<Record<string, unknown>> = {},
  ): Promise<void> {
    const batch = new RegistrationBatch(this.registry);
    try {
      await plugin.activate(batch.context, options);
      const failure = batch.verify(manifest.name, manifest.contributes);
      if (failure) this.report('error: ' + failure);
      else batch.publish();
    } catch (error) {
      if (batch.duplicate) this.report('error: ' + batch.duplicate);
      else this.failure(manifest.name, error);
    }
  }
  failure(name: string, error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    this.report(
      'error: plugin failed to activate: ' + name + ' (' + reason.replace(/[\r\n]/g, ' ') + ')',
    );
  }
}
