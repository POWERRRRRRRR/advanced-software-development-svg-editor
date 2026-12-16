import type { Plugin } from '../../application/Public.js';
import { StatsCommand } from './StatsCommand.js';
export default {
  activate(ctx) {
    ctx.register('commands', 'stats', {
      syntax: 'stats',
      create: (args) => new StatsCommand(args),
    });
  },
} satisfies Plugin;
