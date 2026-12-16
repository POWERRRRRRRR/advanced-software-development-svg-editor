import type {
  Registry,
  Plugin,
  Category,
  Contributions,
  Context,
} from '../application/Extensions.js';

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
    const { name } = manifest;
    const staged: Registry = {
      commands: new Map(),
      shapes: new Map(),
      decorators: new Map(),
      attributes: new Map(),
    };
    let duplicate = '';
    const methods = {
      commands: ['create'],
      shapes: ['create', 'restore'],
      decorators: ['prepare'],
      attributes: ['handles', 'apply'],
    };
    const context: Context = {
      register: <K extends Category>(kind: K, key: string, value: Contributions[K]) => {
        if (!Object.hasOwn(methods, kind) || typeof key !== 'string' || !key.trim())
          throw new Error('invalid registration');
        if (this.registry[kind].has(key) || staged[kind].has(key)) {
          duplicate = kind + '/' + key;
          throw new Error('duplicate registration');
        }
        if (
          !value ||
          methods[kind].some((m) => typeof Reflect.get(value, m) !== 'function') ||
          ('shapes' === kind && Reflect.get(value, 'name') !== key) ||
          (['shapes', 'commands'].includes(kind) &&
            typeof Reflect.get(value, 'syntax') !== 'string')
        )
          throw new Error('invalid registration: ' + kind + '/' + key);
        const entries: Map<string, Contributions[K]> = staged[kind];
        entries.set(key, value);
      },
    };
    try {
      await plugin.activate(context, options);
      if (duplicate) throw new Error('duplicate registration');
      const actual = Object.entries(staged)
        .flatMap(([k, v]) => [...v.keys()].map((n) => k + '/' + n))
        .sort();
      const info = manifest.contributes === undefined ? {} : manifest.contributes;
      const declared =
        info && typeof info === 'object' && !Array.isArray(info)
          ? Object.entries(info)
              .flatMap(([k, v]) =>
                Object.hasOwn(staged, k) &&
                Array.isArray(v) &&
                v.every((n) => typeof n === 'string')
                  ? v.map((n) => k + '/' + n)
                  : ['invalid/' + k],
              )
              .sort()
          : ['invalid'];
      if (JSON.stringify(actual) !== JSON.stringify(declared)) {
        this.report(
          'error: plugin manifest mismatch: ' +
            name +
            ' (declared: ' +
            declared.join(', ') +
            ', registered: ' +
            actual.join(', ') +
            ')',
        );
        return;
      }
      const publish = <K extends Category>(kind: K) => {
        const target: Map<string, Contributions[K]> = this.registry[kind];
        for (const [key, value] of staged[kind]) target.set(key, value);
      };
      for (const kind of Object.keys(staged) as Category[]) publish(kind);
    } catch (e) {
      if (duplicate) this.report('error: duplicate registration: ' + duplicate);
      else this.failure(name, e);
    }
  }
  failure(name: string, error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    this.report(
      'error: plugin failed to activate: ' + name + ' (' + reason.replace(/[\r\n]/g, ' ') + ')',
    );
  }
}
