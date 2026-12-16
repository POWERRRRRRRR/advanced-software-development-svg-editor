// This independent JavaScript package receives everything through the public host contract.
class TitlesCommand {
  constructor(args, prefix) {
    if (args.length) throw new Error('usage: titles');
    this.prefix = prefix;
  }

  async execute(session) {
    const lines = session.document
      .elements()
      .filter((shape) => shape.text !== undefined)
      .map((shape) => this.prefix + shape.id + ' = ' + JSON.stringify(shape.text));
    return lines.length ? lines : ['(no titles)'];
  }
}

export default {
  activate(context, options) {
    const prefix = options.prefix ?? '';
    if (typeof prefix !== 'string') throw new Error('prefix must be a string');
    context.register('commands', 'titles', {
      syntax: 'titles',
      create: (args) => new TitlesCommand(args, prefix),
    });
  },
};
