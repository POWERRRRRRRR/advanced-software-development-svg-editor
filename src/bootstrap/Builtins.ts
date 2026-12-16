import { Circle } from '../domain/Circle.js';
import { Ellipse } from '../domain/Ellipse.js';
import { Group } from '../domain/Group.js';
import { Line } from '../domain/Line.js';
import { Rect } from '../domain/Rect.js';
import { Text } from '../domain/Text.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { CreateCommand } from '../application/commands/CreateCommand.js';
import { DeleteCommand } from '../application/commands/DeleteCommand.js';
import { MoveCommand } from '../application/commands/MoveCommand.js';
import { ScaleCommand } from '../application/commands/ScaleCommand.js';
import { SetCommand } from '../application/commands/SetCommand.js';
import { GroupCommand } from '../application/commands/GroupCommand.js';
import { UngroupCommand } from '../application/commands/UngroupCommand.js';
import { AddToCommand } from '../application/commands/AddToCommand.js';
import { FrontCommand } from '../application/commands/FrontCommand.js';
import { BackCommand } from '../application/commands/BackCommand.js';
import { InitCommand } from '../application/commands/InitCommand.js';
import { ReadCommand } from '../application/commands/ReadCommand.js';
import { SaveCommand } from '../application/commands/SaveCommand.js';
import { CanvasCommand } from '../application/commands/CanvasCommand.js';
import { TreeCommand } from '../application/commands/TreeCommand.js';
import { ShowCommand } from '../application/commands/ShowCommand.js';
import { UndoCommand } from '../application/commands/UndoCommand.js';
import { RedoCommand } from '../application/commands/RedoCommand.js';
import { ClearCommand } from '../application/commands/ClearCommand.js';
import { HelpCommand } from '../application/commands/HelpCommand.js';

import { Primitive } from './Primitive.js';
import type { Registry, CommandDefinition } from '../application/Extensions.js';
import { CommandFactory } from '../application/CommandFactory.js';

export class Builtins {
  readonly registry: Registry;
  readonly factory: ShapeFactory;
  readonly commands: CommandFactory;
  constructor(baseline = false) {
    const primitives = [
      new Primitive('rect', 'create rect <id> <x> <y> <w> <h> [fill]', {
        geometry: ['x', 'y', 'width', 'height'],
        optionalStyle: 'fill',
        build: (id, v, s) => new Rect(id, v[0]!, v[1]!, v[2]!, v[3]!, s),
      }),
      new Primitive('circle', 'create circle <id> <cx> <cy> <r> [fill]', {
        geometry: ['cx', 'cy', 'r'],
        optionalStyle: 'fill',
        build: (id, v, s) => new Circle(id, v[0]!, v[1]!, v[2]!, s),
      }),
      new Primitive('ellipse', 'create ellipse <id> <cx> <cy> <rx> <ry> [fill]', {
        geometry: ['cx', 'cy', 'rx', 'ry'],
        fallback: { rx: 'ry', ry: 'rx' },
        optionalStyle: 'fill',
        build: (id, v, s) => new Ellipse(id, v[0]!, v[1]!, v[2]!, v[3]!, s),
      }),
      new Primitive('line', 'create line <id> <x1> <y1> <x2> <y2> [stroke]', {
        geometry: ['x1', 'y1', 'x2', 'y2'],
        optionalStyle: 'stroke',
        build: (id, v, s) => new Line(id, v[0]!, v[1]!, v[2]!, v[3]!, s),
      }),
      new Primitive('text', 'create text <id> <x> <y> "content"', {
        geometry: ['x', 'y'],
        content: true,
        build: (id, v, s, text) => new Text(id, v[0]!, v[1]!, text, s),
      }),
      new Primitive('g', 'create g <id>', { geometry: [], build: (id, _v, s) => new Group(id, s) }),
    ];
    const shapes = new Map(primitives.map((p) => [p.name, p] as const));
    this.factory = new ShapeFactory(shapes);
    const commands = new Map<string, CommandDefinition>([
      ['init', { syntax: 'init [w] [h]', create: (args) => new InitCommand(args) }],
      ['read', { syntax: 'read <file.svg>', create: (args) => new ReadCommand(args) }],
      ['save', { syntax: 'save [file.svg]', create: (args) => new SaveCommand(args) }],
      ['canvas', { syntax: 'canvas [w] [h]', create: (args) => new CanvasCommand(args) }],
      [
        'create',
        {
          syntax: 'create <type> <id> [params...] [in <containerId>]',
          create: (args) => new CreateCommand(args, this.factory),
        },
      ],
      ['delete', { syntax: 'delete <id>', create: (args) => new DeleteCommand(args) }],
      ['move', { syntax: 'move <id> <dx> <dy>', create: (args) => new MoveCommand(args) }],
      ['scale', { syntax: 'scale <id> <factor>', create: (args) => new ScaleCommand(args) }],
      [
        'set',
        {
          syntax: 'set <id> <attr> <value>',
          create: (args) => new SetCommand(args, [...this.registry.attributes.values()]),
        },
      ],
      [
        'group',
        { syntax: 'group <newGid> <id1> [id2...]', create: (args) => new GroupCommand(args) },
      ],
      ['ungroup', { syntax: 'ungroup <gid>', create: (args) => new UngroupCommand(args) }],
      ['addto', { syntax: 'addto <gid> <id>', create: (args) => new AddToCommand(args) }],
      ['front', { syntax: 'front <id>', create: (args) => new FrontCommand(args) }],
      ['back', { syntax: 'back <id>', create: (args) => new BackCommand(args) }],
      ['tree', { syntax: 'tree [id]', create: (args) => new TreeCommand(args) }],
      ['show', { syntax: 'show <id>', create: (args) => new ShowCommand(args) }],
      ['help', { syntax: 'help', create: (args) => new HelpCommand(args, this.syntax()) }],
      [
        'clear',
        { syntax: 'clear (terminal display only)', create: (args) => new ClearCommand(args) },
      ],
      ['undo', { syntax: 'undo', create: (args) => new UndoCommand(args) }],
      ['redo', { syntax: 'redo', create: (args) => new RedoCommand(args) }],
    ]);
    if (baseline) commands.delete('clear');
    this.commands = new CommandFactory(commands);
    this.registry = { shapes, commands, decorators: new Map(), attributes: new Map() };
  }
  private syntax(): string[] {
    return [...this.registry.commands.values(), ...this.registry.shapes.values()]
      .map((d) => d.syntax)
      .concat('EOF / Ctrl-C: exit; # at the start of a line: comment');
  }
}
