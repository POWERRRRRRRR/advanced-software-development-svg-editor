import type { SvgDocument } from '../domain/SvgDocument.js';
import { Command } from './Command.js';
import type { EditorSession } from './EditorSession.js';

export abstract class EditCommand extends Command {
  #before: SvgDocument | undefined;
  #after: SvgDocument | undefined;
  // Set when an extension can retain a mutable node from this edit.
  protected draftExposed = false;
  protected restoreMessage: string | undefined;
  get undoSummary(): string {
    return this.restoreMessage ?? 'undo: ' + this.summary;
  }
  #summary = '';

  override async execute(session: EditorSession): Promise<readonly string[]> {
    return session.edit(this);
  }
  abstract apply(document: SvgDocument): string;
  capture(before: SvgDocument, draft: SvgDocument, summary: string): SvgDocument {
    const committed = this.draftExposed ? draft.clone() : draft;
    this.#before = before;
    this.#after = committed;
    this.#summary = summary;
    return committed;
  }
  undo(): SvgDocument {
    if (!this.#before) throw new Error('command has not executed');
    return this.#before.clone();
  }
  redo(): SvgDocument {
    if (!this.#after) throw new Error('command has not executed');
    return this.#after.clone();
  }
  get summary(): string {
    return this.#summary;
  }
}
