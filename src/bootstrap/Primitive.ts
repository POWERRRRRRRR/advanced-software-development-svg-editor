import { Numbers } from '../domain/Numbers.js';
import { Shape } from '../domain/Shape.js';
import type { ShapeProvider } from '../domain/ShapeProvider.js';
type Definition = {
  geometry: readonly string[];
  fallback?: Readonly<Record<string, string>>;
  optionalStyle?: string;
  content?: boolean;
  build: (
    id: string,
    values: readonly number[],
    styles: Record<string, string>,
    text: string,
  ) => Shape;
};

export class Primitive implements ShapeProvider {
  constructor(
    readonly name: string,
    readonly syntax: string,
    private readonly definition: Definition,
  ) {}
  create(id: string, parameters: readonly string[]): Shape {
    const definition = this.definition;
    const required = definition.geometry.length + (definition.content ? 1 : 0);
    const maximum = required + (definition.optionalStyle ? 1 : 0);
    if (parameters.length < required || parameters.length > maximum)
      throw new Error(`invalid parameters for ${this.name}`);
    const values = definition.geometry.map((name, index) =>
      Numbers.parse(parameters[index]!, name),
    );
    const styles: Record<string, string> = {};
    if (definition.optionalStyle && parameters.length > required)
      styles[definition.optionalStyle] = parameters[required]!;
    return definition.build(
      id,
      values,
      styles,
      definition.content ? parameters[definition.geometry.length]! : '',
    );
  }

  restore(id: string, attributes: Readonly<Record<string, string>>, text = ''): Shape {
    const definition = this.definition;
    const allowed = [
      ...definition.geometry,
      ...Shape.presentationAttributes,
      'id',
      'transform',
      'style',
      'data-kind',
    ];
    for (const key of Object.keys(attributes)) {
      if (!allowed.includes(key)) throw new Error(`unsupported SVG attribute: ${key}`);
    }
    const values = definition.geometry.map((name) =>
      Numbers.parse(attributes[name] ?? attributes[definition.fallback?.[name] ?? ''] ?? '0', name),
    );
    const styles = Object.fromEntries(
      Shape.presentationAttributes
        .filter((name) => attributes[name] !== undefined)
        .map((name) => [name, attributes[name]!]),
    );
    return definition.build(id, values, styles, text);
  }
}
