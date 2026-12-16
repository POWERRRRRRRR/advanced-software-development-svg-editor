import { Command, type Argument } from '../../application/Public.js';
import type { Directory } from './Directory.js';
export class DirCommand extends Command {
  constructor(
    args: readonly Argument[],
    private readonly directory: Directory,
  ) {
    super(args);
  }
  override async execute(): Promise<readonly string[]> {
    this.arity(0);
    const path = this.directory.cwd();
    try {
      const items = (await this.directory.list(path)).filter(
        (item) => item.name !== '.' && item.name !== '..',
      );
      items.sort(
        (a, b) =>
          Number(b.directory) - Number(a.directory) ||
          (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      );
      return items.length
        ? items.map((item) => (item.directory ? '[DIR]  ' : '[FILE]  ') + item.name)
        : ['(empty directory)'];
    } catch {
      throw new Error('cannot read directory: ' + path);
    }
  }
}
