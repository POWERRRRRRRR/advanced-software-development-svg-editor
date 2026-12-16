import type { Plugin } from '../../application/Public.js';
import { ModifiedStar } from './ModifiedStar.js';
export default {
  activate(ctx) {
    ctx.register('decorators', 'modified-star', new ModifiedStar());
  },
} satisfies Plugin;
