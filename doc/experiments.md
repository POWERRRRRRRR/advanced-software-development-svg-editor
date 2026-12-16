# SVG 编辑器实验记录

[验收报告](README.md) · [运行环境和安装步骤](../README.md) · [自动化测试](../tests/external.test.ts)

以下实验在仓库根目录运行。先执行 `npm ci` 安装依赖。两个脚本都会在临时目录中启动实际的命令行编辑器，并在结束后清理实验文件。

## 1. 标题修改、保存点与撤销

先看动图中最下面的两行。执行 `set` 后，文字行出现星号，矩形行保持原样。执行 `undo` 后，标题和星号一起回到保存时的状态。

![三次查看结构树，分别对应保存、改名和撤销。](images/label-undo.gif)

为方便对照，我们把每一步的 SVG 局部和实际命令输出排在一起。每一帧都从头运行到对应步骤，先执行 `tree`，再把图形导出到临时文件。这样额外的保存操作不会清除下一步需要的撤销记录。

执行 `npm run demo`。脚本使用[演示配置](../examples/demo.config.json)加载五个可选插件及独立的 `titles` 命令。以下是[输入文件](../examples/quickstart.commands)的前五行。

```text
init
create box n1 120 100 160 60 "开始"
save step.svg
set n1 label "准备发布"
tree
```

保存时，文件中的标题为“开始”。改名后，内存中的标题为“准备发布”。此时 `tree` 输出如下。

```text
svg (800x600) *
└── g#n1 (box) *
    ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9
    └── text#n1-label (140,135) "准备发布" *
```

文字有改动，矩形的属性未变。分组和画布包含改动过的文字，因此也显示星号。脚本随后撤销改名并查询图形和文字。

```text
undo
tree
stats
titles
```

标题恢复为“开始”，三处星号全部消失。分组仍是流程图节点，因此类型标记 `(box)` 保留。最后两条查询命令的输出如下。

```text
rect: 1  text: 1  (total 2, containers 1)
• n1-label = "开始"
```

`stats` 按叶子节点计数，`titles` 只读取文字。二者都不产生编辑记录。自动化测试会将本文的输入与命令文件逐行比较，再核对实际输出。

## 2. 修改标题时的调用顺序

下图说明 `set n1 label "准备发布"` 的执行过程。静态依赖关系见[重构前](engineering/before.puml)与[重构后](engineering/after.puml)的模块图。

```mermaid
sequenceDiagram
    participant CLI as CliController
    participant Cmd as SetCommand
    participant S as EditorSession
    participant A as BoxAttributes
    participant D as SvgDocument
    participant H as History
    CLI->>Cmd: execute(session)
    Cmd->>S: edit(command)
    S->>D: clone()
    D-->>S: draft
    S->>Cmd: apply(draft)
    Cmd->>A: handles(view, "label")
    A-->>Cmd: true
    Cmd->>A: apply(box, "label", "准备发布")
    A-->>Cmd: 修改摘要和撤销说明
    Cmd-->>S: 修改摘要
    S->>D: 校验草稿
    alt 校验失败
        S-->>CLI: 报错，保留原文档和历史
    else 校验通过
        S->>Cmd: capture(before, draft, summary)
        Cmd-->>S: 独立快照
        S->>H: record(command)
    end
```

[SetCommand](../src/application/commands/SetCommand.ts) 负责选择处理器。[BoxAttributes](../src/plugins/box/BoxAttributes.ts) 负责识别标题部件。[EditorSession](../src/application/EditorSession.ts) 在校验通过后才替换文档、记录命令。若有多个处理器同时声明可以修改标题，编辑器会在写入之前拒绝本次操作。

## 3. 错误处理、装配与兼容性

执行 `npm run compare`。[对照脚本](../scripts/Compare.ts) 分别通过代码、配置文件和仅启用内置功能三种方式运行编辑器。

| 实验             | 操作                                                    | 实际结果                                                                                                        |
| ---------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 失败后的历史记录 | 保存后改名，执行 `move n1-label 1000 0`，再撤销一次     | 编辑器拒绝单独移动标题。撤销恢复了改名前的内容，失败的命令没有进入历史。                                        |
| 插件装配         | 对同一组命令分别使用 `--code` 和 `--config`             | 标准输出、错误输出、退出码和两份 SVG 分别一致。两次都包含一条故意触发的错误，CLI 返回 1，脚本核对无误后返回 0。 |
| 兼容读写         | 使用 `--builtin` 打开文件并另存，与启用插件时的结果比较 | 副本保留矩形与文字，仅少了 `data-kind="box"`。重新启用插件后，编辑器也无法仅凭该副本恢复节点类型。              |

## 4. 快照隔离的成本

如果直接把草稿用作正式文档，插件保留的图形引用就可能在命令结束后改变文档和撤销记录。[契约测试](../tests/contracts.test.ts)会在编辑结束后用旧引用尝试改色，并检查保存、撤销和重做的结果。

我们在 Windows、Node.js 24.24.0 下对含 10,000 个矩形的分组连续移动 20 次，每轮再检查 20 次撤销和重做。取三轮平均移动耗时的中位数，`p2` 为 18.68 ms，每次编辑都额外复制一份草稿时为 31.05 ms，改为按需复制后为 18.56 ms。

普通移动恢复到了与原版接近的水平。这个实验没有测量创建图形和插件改名的耗时。完整数据见[逐轮记录](engineering/move-benchmark.csv)，运行 `npm run benchmark` 可在当前机器上测量本版本。
