import { SaxesParser } from 'saxes';

export interface Element {
  name: string;
  start: number;
  tokenEnd: number;
  end: number;
  children: Element[];
}

/** Offsets refer to the original UTF-16 buffer, including unsaved edits. */
export class Outline {
  static badge(path: string, file: boolean): string | undefined {
    return file && /\.svg$/i.test(path) ? '[]' : undefined;
  }
  static parse(source: string): Element[] {
    const parser = new SaxesParser();
    const roots: Element[] = [];
    const stack: Element[] = [];
    let start = 0;
    parser.on('opentagstart', () => {
      start = source.lastIndexOf('<', parser.position - 1) + 1;
    });
    parser.on('opentag', (tag) => {
      const id = tag.attributes.id;
      const node: Element = {
        name: id ? tag.name + '#' + id : tag.name,
        start,
        tokenEnd: start + tag.name.length,
        end: 0,
        children: [],
      };
      (stack.at(-1)?.children ?? roots).push(node);
      stack.push(node);
    });
    parser.on('closetag', () => {
      stack.pop()!.end = parser.position;
    });
    try {
      parser.write(source).close();
      return roots;
    } catch {
      // A later document version starts with a fresh parser.
      return [];
    }
  }
}
