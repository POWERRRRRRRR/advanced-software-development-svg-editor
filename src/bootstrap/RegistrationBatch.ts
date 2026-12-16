import type { Category, Context, Contributions, Registry } from '../application/Extensions.js';

const required = {
  commands: { syntax: 'string', create: 'function' },
  shapes: { syntax: 'string', create: 'function', restore: 'function' },
  decorators: { prepare: 'function' },
  attributes: { handles: 'function', apply: 'function' },
} satisfies Record<Category, Record<string, string>>;

/** A fresh batch for each activation. Only the registration callback escapes to a plugin. */
export class RegistrationBatch {
  readonly #pending: Registry = {
    commands: new Map(),
    shapes: new Map(),
    decorators: new Map(),
    attributes: new Map(),
  };
  readonly context: Context = { register: (kind, key, value) => this.add(kind, key, value) };
  duplicate = '';
  #invalid = '';
  constructor(private readonly registry: Registry) {}

  private add<K extends Category>(kind: K, key: string, value: Contributions[K]): void {
    if (!Object.hasOwn(required, kind) || typeof key !== 'string' || !key.trim())
      this.reject('invalid registration');
    if (this.registry[kind].has(key) || this.#pending[kind].has(key)) {
      this.duplicate = 'duplicate registration: ' + kind + '/' + key;
      throw new Error(this.duplicate);
    }
    if (!this.valid(kind, key, value)) this.reject('invalid registration: ' + kind + '/' + key);
    const entries: Map<string, Contributions[K]> = this.#pending[kind];
    entries.set(key, value);
  }
  private valid(kind: Category, key: string, value: Contributions[Category]): boolean {
    if (!value || typeof value !== 'object') return false;
    if (kind === 'shapes' && Reflect.get(value, 'name') !== key) return false;
    return Object.entries(required[kind]).every(
      ([method, type]) => typeof Reflect.get(value, method) === type,
    );
  }
  private reject(message: string): never {
    // A plugin may catch a thrown error. Invalid batches must still never be published.
    this.#invalid = message;
    throw new Error(message);
  }

  private declarations(info: unknown): string[] {
    if (!info || typeof info !== 'object' || Array.isArray(info)) return ['invalid'];
    const keys: string[] = [];
    for (const [kind, names] of Object.entries(info)) {
      if (
        !Object.hasOwn(required, kind) ||
        !Array.isArray(names) ||
        !names.every((n) => typeof n === 'string')
      )
        return ['invalid/' + kind];
      for (const name of names) keys.push(kind + '/' + name);
    }
    return keys.sort();
  }
  verify(name: string, info: unknown = {}): string | undefined {
    if (this.duplicate) return this.duplicate;
    if (this.#invalid) throw new Error(this.#invalid);
    const declared = this.declarations(info);
    const actual = Object.entries(this.#pending)
      .flatMap(([k, v]) => [...v.keys()].map((n) => k + '/' + n))
      .sort();
    if (JSON.stringify(actual) === JSON.stringify(declared)) return;
    return (
      'plugin manifest mismatch: ' +
      name +
      ' (declared: ' +
      declared.join(', ') +
      ', registered: ' +
      actual.join(', ') +
      ')'
    );
  }
  publish(): void {
    for (const kind of Object.keys(this.#pending) as Category[]) {
      const target: Map<string, Contributions[Category]> = this.registry[kind];
      for (const [key, value] of this.#pending[kind]) target.set(key, value);
    }
  }
}
