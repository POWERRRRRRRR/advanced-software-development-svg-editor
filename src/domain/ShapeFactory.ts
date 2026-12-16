import type { Shape } from './Shape.js';
import type { ShapeProvider } from './ShapeProvider.js';
export class ShapeFactory {
  constructor(private readonly providers: ReadonlyMap<string, ShapeProvider>) {}
  fromArguments(type: string, id: string, parameters: readonly string[]): Shape {
    const provider = this.provider(type);
    return this.checked(provider.create(id, parameters), type, id, provider.element ?? type);
  }
  fromAttributes(
    tag: string,
    id: string,
    attributes: Readonly<Record<string, string>>,
    text = '',
  ): Shape {
    const marker = attributes['data-kind'];
    const marked = marker ? this.providers.get(marker) : undefined;
    const provider = marked?.element ? marked : this.provider(tag);
    if ((provider.element ?? provider.name) !== tag)
      throw new Error('invalid element: ' + provider.name);
    return this.checked(provider.restore(id, attributes, text), provider.name, id, tag);
  }
  private checked(shape: Shape, type: string, id: string, tag: string): Shape {
    if (shape?.id !== id || shape.kind !== type || shape.parent)
      throw new Error('invalid shape: ' + type);
    if (shape.tag !== tag) throw new Error('invalid element: ' + type);
    return shape;
  }
  private provider(type: string): ShapeProvider {
    const result = this.providers.get(type);
    if (!result) throw new Error('unknown shape type: ' + type + ' (is the plugin loaded?)');
    return result;
  }
}
