import { Group, type Shape } from '../../application/Public.js';

export class Box extends Group {
  // Capture only after the codec has attached both parts, including imported layouts.
  #layout: string | undefined;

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
    const rect = this.part('rect').attributes;
    const label = this.part('label').attributes;
    const layout = [rect.x, rect.y, rect.width, rect.height, label.x, label.y].join(',');
    this.#layout ??= layout;
    if (layout !== this.#layout)
      throw new Error('protected box geometry: edit ' + this.label + ' as a whole');
  }
  override move(dx: number, dy: number): void {
    if (this.#layout !== undefined) this.validateParts();
    super.move(dx, dy);
    this.#layout = undefined;
  }
  override scale(factor: number): void {
    if (this.#layout !== undefined) this.validateParts();
    super.scale(factor);
    this.#layout = undefined;
  }
  override remove(shape: Shape): void {
    if (shape === this.part('rect') || shape === this.part('label'))
      throw new Error('required box part: ' + shape.id);
    super.remove(shape);
  }
  override clone(): Box {
    const result = new Box(this.id, this.presentation());
    for (const child of this.children) result.insert(child.clone());
    result.#layout = this.#layout;
    return result;
  }
}
