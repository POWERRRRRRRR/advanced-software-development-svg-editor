import type { ShapeProvider } from '../domain/ShapeProvider.js';
import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { Command } from './Command.js';
import type { Argument } from './Argument.js';

export interface CommandDefinition {
  syntax: string;
  create(args: readonly Argument[]): Command;
}
export interface AttributeHandler {
  handles(shape: Readonly<Pick<Shape, 'id' | 'tag' | 'kind'>>, attribute: string): boolean;
  apply(shape: Shape, attribute: string, value: string): { summary: string; undo?: string };
}
export interface TreeDecorator {
  prepare(document: SvgDocument, saved: SvgDocument): (shape?: Shape) => string;
}
export interface Contributions {
  shapes: ShapeProvider;
  commands: CommandDefinition;
  attributes: AttributeHandler;
  decorators: TreeDecorator;
}
export type Category = keyof Contributions;
export type Registry = { [K in Category]: Map<string, Contributions[K]> };
export interface Context {
  register<K extends Category>(category: K, name: string, value: Contributions[K]): void;
}
export interface Plugin {
  activate(context: Context, options: Readonly<Record<string, unknown>>): void | Promise<void>;
}
