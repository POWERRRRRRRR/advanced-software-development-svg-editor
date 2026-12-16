import type { Shape } from './Shape.js';
export interface ShapeProvider {
  readonly name: string;
  readonly element?: string;
  readonly syntax: string;
  create(id: string, parameters: readonly string[]): Shape;
  restore(id: string, attributes: Readonly<Record<string, string>>, text: string): Shape;
}
