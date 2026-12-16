import type { TreeDecorator } from '../../application/Public.js';
export class BoxTag implements TreeDecorator {
  prepare() {
    return (shape?: { kind: string }) => (shape?.kind === 'box' ? '(box)' : '');
  }
}
