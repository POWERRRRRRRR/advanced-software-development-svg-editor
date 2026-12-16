import type { Plugin } from '../../application/Public.js';
import { BoxTag } from './BoxTag.js';
export default {
  activate(ctx) {
    ctx.register('decorators', 'box-type-label', new BoxTag());
  },
} satisfies Plugin;
