import * as vscode from 'vscode';
import { Outline, type Element } from './Outline.js';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider({
      async provideFileDecoration(uri, token) {
        if (!Outline.badge(uri.path, true)) return;
        try {
          const stat = await vscode.workspace.fs.stat(uri);
          const badge = Outline.badge(uri.path, (stat.type & vscode.FileType.File) !== 0);
          if (badge && !token.isCancellationRequested)
            return new vscode.FileDecoration(badge, 'SVG');
        } catch {
          return;
        }
        return;
      },
    }),
    vscode.languages.registerDocumentSymbolProvider(
      { pattern: '**/*.[sS][vV][gG]' },
      {
        provideDocumentSymbols(document, token) {
          const symbol = (element: Element): vscode.DocumentSymbol => {
            const origin = document.positionAt(element.start);
            const result = new vscode.DocumentSymbol(
              element.name,
              '',
              element.children.length ? vscode.SymbolKind.Module : vscode.SymbolKind.Field,
              new vscode.Range(
                document.positionAt(element.start - 1),
                document.positionAt(element.end),
              ),
              new vscode.Range(origin, document.positionAt(element.tokenEnd)),
            );
            result.children = element.children.map(symbol);
            return result;
          };
          try {
            return token.isCancellationRequested
              ? []
              : Outline.parse(document.getText()).map(symbol);
          } catch {
            return [];
          }
        },
      },
    ),
  );
}
