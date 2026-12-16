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
        ShapeFactory: rev === 'final' ? '按固定表创建及读回' : '按注册名创建及读回',
        CommandFactory: '分派命令',
        Activation: '检查并发布一批注册',
        PluginResolver: '解析包名、目录与入口文件',
        RegistrationBatch: '暂存、校验与原子发布插件贡献',
        PluginLoader: '解析配置与模块',
        Primitive: '按参数模式构造基本图形',
        Builtins: '注册内置图形与命令',
        CodePlugins: '代码装配入口',
        TreePresenter: rev === 'final' ? '格式化结构树和详情' : '树行渲染与标签组合',
        EditorSession: rev === 'final' ? '文档事务及历史' : '文档事务和保存点',
        Extensions: '扩展接口与注册类型',
        Public: '插件公开 API',
        Main: '连接启动参数、会话与 REPL',
        index: '注册入口',
        CliController: '将输入转为命令并归一化错误',
        Repl: '终端交互和脚本读写',
        Tokenizer: '分词及引号转义',
        FileAccess: '隔离文件读写操作',
        FileDocumentRepository: '文档编解码和原子替换',
        NodeFileAccess: 'Node 文件接口实现',
        PreviewPage: '浏览器预览页面',
        PreviewServer: '提供本地预览和版本缓存',
        SvgCodec: 'SVG 编解码与子树组装',
        SvgStyles: '样式和长度归一化',
        UniformTransform: '组合平移和等比变换',
        XmlElement: '保序 XML 节点转换',
        XmlInputValidator: '拒绝异常 XML 输入',
        Argument: '命令参数和引用标志',
        Command: '执行接口与参数约束',
        DocumentPresenter: '树与详情展示端口',
        DocumentRepository: '文档持久化端口',
        EditCommand: '修改草稿并持有撤销快照',
        History: '撤销和重做栈',
        Version: '版本标识',
        ShapeProvider: '创建和读回契约',
        SvgDocument: '画布及全局 ID 和父子约束',
        Numbers: '数字解析及有限值验证',
        Group: '组合与子节点所有权',
        GeometryShape: '几何属性变换及校验',
        Shape: '图形标识和共享样式',
        Circle: '圆',
        Line: '线段',
        Text: '文本',
        Rect: '矩形',
        Ellipse: '椭圆',
        Box: '组合部件约束',
        BoxProvider: '创建及恢复复合图形',
        BoxTag: '标注组合类型',
        BoxAttributes: '填充和标题转发',
        Directory: '目录访问端口',
        NodeDirectory: '读取当前目录直接项',
        ModifiedStar: '比较保存点并传播星号',
        Outline: '提取原文范围及 SVG 标识',
        extension: '注册文件装饰和符号源',
        AddToCommand: '改变父级',
        BackCommand: '置底',
        CanvasCommand: '调整画布',
        ClearCommand: '清屏',
        CreateCommand: '创建图形',
        DeleteCommand: '删除子树',
        FrontCommand: '置顶',
        GroupCommand: '组成分组',
        HelpCommand: '列出语法',
        InitCommand: '初始化',
        MoveCommand: '平移',
        ReadCommand: '导入文档',
        RedoCommand: '重做',
        SaveCommand: '保存',
        ScaleCommand: '缩放',
        SetCommand: '设置属性',
        ShowCommand: '查询详情',
        TreeCommand: '展开结构树',
        UndoCommand: '撤销',
        UngroupCommand: '解组',
        StatsCommand: '统计叶子及容器',
        DirCommand: '排序并列出子项',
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
    const label = ref === 'p2' ? 'p2' : 'current';
    const lines = [
      [
        '范围',
        'final 行数',
        label + ' 行数',
        '行数变化',
        'final CC',
        label + ' CC',
        'CC 变化',
      ].join(','),
    ];
    for (const role of ['内核', '装配处', '插件', 'CLI', 'VS Code']) {
      const totals = [before, after].map((files) =>
        files
          .filter((f) => (role === 'CLI' ? f.role !== 'VS Code' : role === f.role))
          .reduce((r, f) => ({ lines: r.lines + f.lines, cc: r.cc + f.cc }), { lines: 0, cc: 0 }),
      );
      const [a, b] = totals as [{ lines: number; cc: number }, { lines: number; cc: number }];
      lines.push([role, a.lines, b.lines, b.lines - a.lines, a.cc, b.cc, b.cc - a.cc].join(','));
    }
    for (const [name, files] of [
      ['final', before],
      [label, after],
    ] as const) {
      writeFileSync(
        target + '/' + name + '.csv',
        ['文件,分区,职责,物理行数,CC', ...files.map((f) => Object.values(f).join(','))].join('\n') +
          '\n',
      );
    }
    writeFileSync(
      target + (label === 'p2' ? '/delta.csv' : '/delta-current.csv'),
      lines.join('\n') + '\n',
    );
    console.log(lines.join('\n'));
  }
}
Metrics.run(process.argv[2] ?? 'HEAD');
