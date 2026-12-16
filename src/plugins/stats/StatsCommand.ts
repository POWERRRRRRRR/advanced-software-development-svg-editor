import { Command, type Argument, type EditorSession } from '../../application/Public.js';

export class StatsCommand extends Command {
  constructor(args: readonly Argument[]) {
    super(args);
  }
  override async execute(session: EditorSession): Promise<readonly string[]> {
    this.arity(0);
    const counts = new Map<string, number>();
    let total = 0,
      containers = 0;
    for (const node of session.document.elements()) {
      if (node.isContainer) {
        containers++;
        continue;
      }
      counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
      total++;
    }
    return [
      [
        ...[...counts].map(([key, count]) => key + ': ' + count),
        '(total ' + total + ', containers ' + containers + ')',
      ].join('  '),
    ];
  }
}
