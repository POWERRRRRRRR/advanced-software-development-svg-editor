import type { Argument } from './Argument.js';
import type { CommandDefinition } from './Extensions.js';
import type { Command } from './Command.js';

export class CommandFactory {
  constructor(private readonly definitions: ReadonlyMap<string, CommandDefinition>) {}
  create(name: string, args: readonly Argument[]): Command {
    const definition = this.definitions.get(name);
    if (!definition) throw new Error('unknown command: ' + name);
    const command = definition.create(args);
    if (typeof command?.execute !== 'function') throw new Error('invalid command: ' + name);
    return command;
  }
}
