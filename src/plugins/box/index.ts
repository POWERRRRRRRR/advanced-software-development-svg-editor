import type { Plugin } from '../../application/Public.js';
import { BoxProvider } from './BoxProvider.js';
import { BoxAttributes } from './BoxAttributes.js';
export default {
  activate(ctx) {
    ctx.register('shapes', 'box', new BoxProvider());
    ctx.register('attributes', 'box-attributes', new BoxAttributes());
  },
} satisfies Plugin;
