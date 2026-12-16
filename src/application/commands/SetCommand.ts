import type { AttributeHandler } from '../Extensions.js';
import type { Argument } from '../Argument.js';
import { EditCommand } from '../EditCommand.js';
import type { SvgDocument } from '../../domain/SvgDocument.js';

export class SetCommand extends EditCommand {
  constructor(
    args: readonly Argument[],
    private readonly handlers: readonly AttributeHandler[] = [],
  ) {
    super(args);
  }
  override apply(document: SvgDocument): string {
    this.arity(3);
    const [id, attribute, value] = this.values;
    const shape = document.find(id!);
    const view = Object.freeze({ id: shape.id, kind: shape.kind, tag: shape.tag });
    const hits = this.handlers.filter((handler) => {
      const matches = handler.handles(view, attribute!);
      if (typeof matches !== 'boolean') throw new Error('invalid attribute match: ' + attribute);
      return matches;
    });
    if (hits.length > 1) throw new Error('ambiguous attribute: ' + attribute);
    if (hits[0]) {
      this.draftExposed = true;
      const result = hits[0].apply(shape, attribute!, value!);
      if (
        typeof result?.summary !== 'string' ||
        (result.undo !== undefined && typeof result.undo !== 'string')
      )
        throw new Error('invalid attribute result: ' + attribute);
      this.restoreMessage = result.undo;
      return result.summary;
    }
    shape.set(attribute!, value!);
    return `${shape.label} updated: ${attribute}=${JSON.stringify(value)}`;
  }
}
