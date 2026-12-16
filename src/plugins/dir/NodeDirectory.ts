import { readdir } from 'node:fs/promises';
import type { Directory, Entry } from './Directory.js';
export class NodeDirectory implements Directory {
  cwd(): string {
    return process.cwd();
  }
  async list(path: string): Promise<Entry[]> {
    return (await readdir(path, { withFileTypes: true }))
      .filter((item) => item.isDirectory() || item.isFile())
      .map((item) => ({ name: item.name, directory: item.isDirectory() }));
  }
}
