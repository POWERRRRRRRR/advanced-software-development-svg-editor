import { Rect, Text, Numbers, Shape, type ShapeProvider } from '../../application/Public.js';
import { Box } from './Box.js';
export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly element = 'g';
  readonly syntax = 'create box <id> <x> <y> <w> <h> "label" [in <containerId>]';
  create(id: string, parameters: readonly string[]): Box {
    if (parameters.length !== 5) throw new Error('invalid parameters for box');
    const n = (index: number) =>
      Numbers.parse(parameters[index]!, ['x', 'y', 'width', 'height'][index]);
    const x = n(0),
      y = n(1);
    const box = new Box(id);
    box.insert(new Rect(id + '-rect', x, y, n(2), n(3), { fill: '#4a90d9' }));
    box.insert(new Text(id + '-label', x + 20, y + 35, parameters[4]!));
    return box;
  }
  restore(id: string, attributes: Readonly<Record<string, string>>): Box {
    const styles: Record<string, string> = {};
    for (const [key, value] of Object.entries(attributes)) {
      if (Shape.presentationAttributes.includes(key)) styles[key] = value;
      else if (key !== 'id' && key !== 'data-kind')
        throw new Error('unsupported SVG attribute: ' + key);
    }
    // The codec attaches the decoded children. Validation runs on the complete document.
    return new Box(id, styles);
  }
}
