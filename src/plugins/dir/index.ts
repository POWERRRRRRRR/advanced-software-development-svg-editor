import type { Plugin } from '../../application/Public.js';
import { DirCommand } from './DirCommand.js';
import { NodeDirectory } from './NodeDirectory.js';
export default {
  activate(ctx) {
    const directory = new NodeDirectory();
    ctx.register('commands', 'dir', {
      syntax: 'dir',
      create: (args) => new DirCommand(args, directory),
    });
  },
} satisfies Plugin;
