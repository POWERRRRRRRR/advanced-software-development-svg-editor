import { Group, type Shape } from '../../application/Public.js';

export class Box extends Group {
  override get kind(): string {
    return 'box';
  }
  override get mayUngroup(): boolean {
    return false;
  }
  override get creation(): string {
    return (
      this.label +
      ' created (g#' +
      this.id +
      ' + rect#' +
      this.id +
      '-rect + text#' +
      this.id +
      '-label)'
    );
  }
  override get attributes() {
    return { ...super.attributes, 'data-kind': this.kind };
  }
  part(suffix: 'rect' | 'label'): Shape {
    const id = this.id + '-' + suffix;
    const child = this.children.find((c) => c.id === id);
    if (child?.kind !== (suffix === 'rect' ? 'rect' : 'text'))
      throw new Error('invalid box part: ' + id);
    return child;
  }
  override validateParts(): void {
    this.part('rect');
    this.part('label');
  }
  override remove(shape: Shape): void {
    if (shape === this.part('rect') || shape === this.part('label'))
      throw new Error('required box part: ' + shape.id);
    super.remove(shape);
  }
  override clone(): Box {
    const result = new Box(this.id, this.presentation());
    for (const child of this.children) result.insert(child.clone());
    return result;
  }
}
