export interface Entry {
  name: string;
  directory: boolean;
}
export interface Directory {
  cwd(): string;
  list(path: string): Promise<readonly Entry[]>;
}
