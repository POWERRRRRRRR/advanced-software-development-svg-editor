import type { TreeDecorator, SvgDocument, Shape } from '../../application/Public.js';
export class ModifiedStar implements TreeDecorator {
  #changed = new Set<string>();
  #root = false;
  prepare(current: SvgDocument, saved: SvgDocument) {
    const changed = new Set<string>();
    const ids = (list: readonly Shape[]) => list.map((node) => node.id);
    const attributes = (node: Shape) =>
      Object.entries(node.attributes).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const signature = (node: Shape) =>
      JSON.stringify([
        node.kind,
        node.parent?.parent ? node.parent.id : null,
        node.text,
        attributes(node),
        ids(node.children),
      ]);
    for (const node of current.elements().reverse()) {
      if (
        !saved.has(node.id) ||
        signature(node) !== signature(saved.find(node.id)) ||
        node.children.some((child) => changed.has(child.id))
      )
        changed.add(node.id);
    }
    this.#changed = changed;
    this.#root =
      changed.size > 0 ||
      current.width !== saved.width ||
      current.height !== saved.height ||
      JSON.stringify(ids(current.children)) !== JSON.stringify(ids(saved.children));
    const dirty = this.#changed,
      root = this.#root;
    return (node?: Shape) => ((node ? dirty.has(node.id) : root) ? '*' : '');
  }
}
