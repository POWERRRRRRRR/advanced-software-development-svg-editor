import type { Shape } from './Shape.js';
import type { ShapeProvider } from './ShapeProvider.js';
export class ShapeFactory {
  constructor(private readonly providers: ReadonlyMap<string, ShapeProvider>) {}
  fromArguments(type: string, id: string, parameters: readonly string[]): Shape {
    return this.checked(this.provider(type).create(id, parameters), type, id);
  }
  fromAttributes(
    tag: string,
    id: string,
    attributes: Readonly<Record<string, string>>,
    text = '',
  ): Shape {
    const marker = attributes['data-kind'];
    const type = marker && this.providers.get(marker)?.element === tag ? marker : tag;
    const result = this.checked(this.provider(type).restore(id, attributes, text), type, id);
    if (result.tag !== tag) throw new Error('invalid element: ' + type);
    return result;
  }
  private checked(shape: Shape, type: string, id: string): Shape {
    if (shape?.id !== id || shape.kind !== type || shape.parent)
      throw new Error('invalid shape: ' + type);
    return shape;
  }
  private provider(type: string): ShapeProvider {
    const result = this.providers.get(type);
    if (!result) throw new Error('unknown shape type: ' + type + ' (is the plugin loaded?)');
    return result;
  }
}
