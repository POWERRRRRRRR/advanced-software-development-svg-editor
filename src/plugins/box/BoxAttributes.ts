import type { AttributeHandler, Shape } from '../../application/Public.js';
import { Box } from './Box.js';
export class BoxAttributes implements AttributeHandler {
  handles(shape: { readonly kind: string }, attr: string): boolean {
    return shape.kind === 'box' && (attr === 'fill' || attr === 'label');
  }
  apply(shape: Shape, attr: string, value: string) {
    if (!(shape instanceof Box)) throw new Error('invalid box: ' + shape.id);
    if (attr === 'fill') {
      const target = shape.part('rect');
      target.set('fill', value);
      return { summary: shape.label + ' fill propagated to ' + target.id };
    }
    const text = shape.part('label');
    const before = text.text;
    text.set('text', value);
    return {
      summary: shape.label + ' label updated: ' + JSON.stringify(value),
      undo: shape.label + ' label restored: ' + JSON.stringify(before),
    };
  }
}
