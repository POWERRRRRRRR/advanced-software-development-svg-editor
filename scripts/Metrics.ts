import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

class Metrics {
  static git(...args: string[]): string {
    return execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
  }
  static inspect(rev: string) {
    const files = this.git('ls-tree', '-r', '--name-only', rev, '--', 'src', 'vscode/src')
      .split('\n')
      .filter((p) => p.endsWith('.ts'));
    return files.map((path) => {
      const code = execFileSync('git', ['show', rev + ':' + path], { encoding: 'utf8' });
      const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
      let cc = 0;
      const visit = (n: ts.Node): void => {
        if (
          (ts.isFunctionLike(n) && 'body' in n && n.body) ||
          ts.isIfStatement(n) ||
          ts.isConditionalExpression(n) ||
          ts.isCaseClause(n) ||
          ts.isCatchClause(n) ||
          ts.isIterationStatement(n, false) ||
          (ts.isBinaryExpression(n) &&
            [
              ts.SyntaxKind.AmpersandAmpersandToken,
              ts.SyntaxKind.BarBarToken,
              ts.SyntaxKind.QuestionQuestionToken,
            ].includes(n.operatorToken.kind))
        )
          cc++;
        ts.forEachChild(n, visit);
      };
      visit(file);
      const [, folder, part] = path.split('/');
      const role = path.startsWith('vscode/')
        ? 'VS Code'
        : folder === 'plugins'
          ? '插件'
          : folder === 'bootstrap'
            ? '装配处'
            : '内核';
      const name = path.split('/').at(-1)!.slice(0, -3);
      const scope: Record<string, string> = {
        domain: '图形与文档约束',
        application: '用例和扩展契约',
        adapters: '输入输出适配',
        bootstrap: '内置能力与启动组装',
        plugins: '按包提供扩展',
        src: '编辑器符号与装饰',
      };
      const detail: Record<string, string> = {
        ShapeFactory: '按注册名创建及读回',
        CommandFactory: '分派命令',
        Activation: '检查并发布一批注册',
        PluginLoader: '解析配置与模块',
        Primitive: '按参数模式构造基本图形',
        Builtins: '注册内置图形与命令',
        CodePlugins: '代码装配入口',
        TreePresenter: '树行渲染与标签组合',
        EditorSession: '文档事务和保存点',
        Extensions: '扩展接口与注册类型',
        Public: '插件公开 API',
        Main: '连接启动参数、会话与 REPL',
        index: '注册入口',
      };
      return {
        path,
        role,
        responsibility: [
          scope[folder!],
          folder === 'plugins' || folder === 'adapters' ? part : '',
          detail[name] ?? name,
        ]
          .filter(Boolean)
          .join(' / '),
        lines: code.split('\n').length - Number(code.endsWith('\n')),
        cc,
      };
    });
  }
  static run(ref: string) {
    const before = this.inspect('final'),
      after = this.inspect(ref);
    const target = 'docs/metrics';
    mkdirSync(target, { recursive: true });
    const lines = ['范围,final 行数,p2 行数,行数变化,final CC,p2 CC,CC 变化'];
    for (const role of ['内核', '装配处', '插件', 'CLI', 'VS Code']) {
      const totals = [before, after].map((files) =>
        files
          .filter((f) => (role === 'CLI' ? f.role !== 'VS Code' : role === f.role))
          .reduce((r, f) => ({ lines: r.lines + f.lines, cc: r.cc + f.cc }), { lines: 0, cc: 0 }),
      );
      const [a, b] = totals as [{ lines: number; cc: number }, { lines: number; cc: number }];
      lines.push([role, a.lines, b.lines, b.lines - a.lines, a.cc, b.cc, b.cc - a.cc].join(','));
    }
    for (const [label, files] of [
      ['final', before],
      ['p2', after],
    ] as const) {
      writeFileSync(
        target + '/' + label + '.csv',
        ['文件,分区,职责,物理行数,CC', ...files.map((f) => Object.values(f).join(','))].join('\n') +
          '\n',
      );
    }
    writeFileSync(target + '/delta.csv', lines.join('\n') + '\n');
    console.log(lines.join('\n'));
  }
}
Metrics.run(process.argv[2] ?? 'HEAD');
