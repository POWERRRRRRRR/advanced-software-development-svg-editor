# 高级软件开发技术 · SVG 编辑器入门

## 这次作业要求我们做什么？

Lab1 里，我们写了一个命令行编辑器，可以创建图形、修改属性、读写 SVG 文件，还可以撤销和重做。到了第二阶段，老师要求我们做两件事。

1. 给 VS Code 写一个扩展。用户要能在文件列表里认出 SVG 文件，也能从大纲跳到某个图形的源码。
2. 改造 Lab1 的编辑器。以后别人想增加图形或命令时，应该能单独写一个插件，沿用原来的编辑器内核。

这两部分的代码都在本仓库里。小组作业的第三部分是 DeepSeek Harness 插件，我们在另一个仓库里开发。

下面用一个流程图节点说明我们做了哪些改动。SVG 用文本描述图形。你在图上看到一个写着“开始”的方框，打开文件却能看到两个元素，一个表示矩形，另一个表示文字。我们写了一个叫 `box` 的插件，把它们放进同一个分组。要把节点 `n1` 向右移动 80 个单位，输入 `move n1 80 0` 就可以同时移动矩形和文字。

## 1. 创建节点，改标题，再撤销

请先安装 Git 和 Node.js，Node.js 至少需要 22.13，推荐使用 24。第一次下载项目时，在终端里依次执行以下命令。如果已经在 `feat/phase2-svg` 分支的仓库根目录里，只需执行最后两行。

```sh
git clone --branch feat/phase2-svg https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor.git
cd advanced-software-development-svg-editor
npm ci
npm run demo
```

`npm run demo` 会在临时目录里自动执行[下面这 9 条命令](../examples/quickstart.commands)，结束后清理临时文件。你可以直接对照下文看输出。

如果想自己逐条输入，请先运行 `npm run cli -- --config examples/demo.config.json`。手动执行 `save step.svg` 会把文件写到当前目录。如果这里已有同名文件，请换一个文件名，以免覆盖。

### 第一次查看图形结构

```text
init
create box n1 120 100 160 60 "开始"
save step.svg
set n1 label "准备发布"
tree
```

`init` 新建一张空白画布。第二条命令创建一个名叫 `n1` 的节点，矩形左上角在 `(120, 100)`，宽 160，高 60，标题是“开始”。我们先保存文件，再把标题改为“准备发布”。此时，文件里仍然是“开始”，编辑器里已经是“准备发布”。

输入 `tree` 可以看到画布里的图形和它们的分组关系。

```text
svg (800x600) *
└── g#n1 (box) *
    ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9
    └── text#n1-label (140,135) "准备发布" *
```

`g#n1` 是分组，下面的 `rect` 和 `text` 分别是矩形和文字。每行末尾的星号表示这一项或它下面的内容与上次保存时不同。我们只改了文字，所以文字、分组和画布三行都有星号，矩形那一行没有。

### 撤销后，为什么还有 `(box)`？

```text
undo
tree
stats
titles
```

执行 `undo` 后再查看结构树，标题已经恢复成“开始”，星号也都消失了。`(box)` 仍然显示，因为它标明的是分组类型。撤销改标题这一步，并没有改变分组类型。

最后两条命令的输出如下。

```text
rect: 1  text: 1  (total 2, containers 1)
• n1-label = "开始"
```

`stats` 把矩形和文字分别计为一个图形，把它们所属的分组计为一个容器。最外层的画布不参与计数。`titles` 列出图中的文字元素及其内容。这里仅有一个文字元素，它的 ID 是 `n1-label`，内容是“开始”。

## 2. 在 VS Code 里找到图形对应的源码

这一步用仓库自带的 [example.svg](../vscode/demo/example.svg)。它和刚才创建的文件不同，里面有一个 ID 为 `start` 的矩形。

1. 用 VS Code 打开仓库根目录，按 F5，选择 **SVG · Explorer + Outline**。新窗口的文件列表里，`example.svg` 右侧有 `[]` 标记。普通文件 `notes.txt` 和目录 `folder.svg` 旁边都没有这个标记。
2. 打开 `example.svg`。如果看到的是图片，右键单击编辑器标签页，选择“重新打开编辑器方式”，再选“文本编辑器”。
3. 展开资源管理器下方的“大纲”（Outline），单击 `rect#start`。光标会跳到第 3 行第 6 列，正好是 `rect` 的第一个字母。第 5 行的 `text` 元素没有 ID，所以大纲里只显示 `text`。
4. 把矩形的 ID 从 `start` 改成 `begin`。即使没有保存，大纲中也能看到 `rect#begin`。删掉文件末尾 `</svg>` 的右尖括号，大纲会暂时清空。按 Ctrl+Z 补回右尖括号，大纲就会恢复。

[跳转截图](images/go.png) · [扩展源码](../vscode/src/extension.ts) · [实现和测试过程](vscode.md)

## 3. 终端里的一条命令是怎么执行的？

以 `set n1 label "准备发布"` 为例。Lab1 已经有 `set` 命令，当时只能修改图形本身支持的属性。现在要修改的是节点 `n1` 的标题，实际写入的位置却是它下面的文字元素 `n1-label`。这个对应关系由 `box` 插件定义。

1. [EditorSession.edit](../src/application/EditorSession.ts) 先复制当前文档。接下来的修改都在这份副本上进行。
2. [SetCommand.apply](../src/application/commands/SetCommand.ts) 找到 `n1`，检查哪些插件能处理这种图形的 `label` 属性。
3. 默认配置中只有 `box` 插件处理这个属性。编辑器调用 [BoxAttributes.apply](../src/plugins/box/BoxAttributes.ts)，把“准备发布”写入 `n1-label`。
4. 编辑器检查整份副本。检查通过后，编辑器才用副本替换当前文档，并记录这次修改。这样，用户只需执行一次 `undo` 就能恢复原来的标题。

下图也列出了其他情况。例如，如果两个插件都定义了同一个属性的修改规则，编辑器会报错，原来的内容保持不变。

```mermaid
flowchart TD
    A["输入 set 命令"] --> B["复制文档，在副本中查找目标图形"]
    B --> C{"有几个处理器支持这个属性？"}
    C -->|没有| D["按图形原有的属性规则修改"]
    C -->|一个| E["调用该处理器修改属性"]
    C -->|多个| F["报错，保留原文档和编辑历史"]
    D --> G{"修改和文档检查是否都成功？"}
    E --> G
    G -->|是| H["替换当前文档，记录一次编辑"]
    G -->|否| F
```

### 开发新插件时要实现哪个接口？

| 你要增加的功能               | 接口               | 可以参考的代码                                                                                                                         |
| ---------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 创建新图形，或从文件中恢复它 | `ShapeProvider`    | [BoxProvider](../src/plugins/box/BoxProvider.ts) 创建带标题的矩形框                                                                    |
| 增加终端命令                 | `Command`          | [stats](../src/plugins/stats/StatsCommand.ts) 统计图形，[dir](../src/plugins/dir/DirCommand.ts) 列出当前目录的内容                     |
| 定义某种图形的属性怎么改     | `AttributeHandler` | [BoxAttributes](../src/plugins/box/BoxAttributes.ts) 修改矩形填色或标题文字                                                            |
| 在结构树的行尾增加标记       | `TreeDecorator`    | [BoxTag](../src/plugins/box-tag/BoxTag.ts) 标注分组类型，[ModifiedStar](../src/plugins/modified-star/ModifiedStar.ts) 标出未保存的修改 |

## 4. 如何确认一条命令来自插件？

前面用过的 `titles` 是我们为演示单独写的命令。可以分别用下面两种方式启动编辑器，输入 `help`，对比命令列表。按 Ctrl+C 退出第一次会话后，再启动第二次。

| 在终端中运行                                        | 输入 `help` 后的结果                                |
| --------------------------------------------------- | --------------------------------------------------- |
| `npm run cli`                                       | 默认配置中没有 `titles`，命令列表里也没有它         |
| `npm run cli -- --config examples/demo.config.json` | 演示配置额外加载了 `titles`，命令列表里会多出这一行 |

这个插件只有两个文件。我们在 [package.json](../examples/titles/package.json) 里声明命令名，在 [TitlesCommand.js](../examples/titles/TitlesCommand.js) 里注册命令并编写查询逻辑。你还可以把[演示配置](../examples/demo.config.json)中的 `prefix` 从 `"• "` 改为 `"标题 "`，再运行 `npm run demo`。最后一行会变成 `标题 n1-label = "开始"`。这个改动只涉及配置文件。

## 怎么核对作业要求？

老师要求我们用两种方式加载同一组插件。方式 A 由开发者在[启动代码](../src/bootstrap/CodePlugins.ts)里指定插件，方式 B 由使用者在[配置文件](../plugins.config.json)里选择插件。两种方式下输入相同的命令，输出应该完全一致。

- 运行 `npm run check`，检查代码、执行测试并构建项目。最后会自动回放四组命令。测试也会把基础会话的结果与 Lab1 原版逐字节比较。
- 构建后，运行 `npm run replay` 可以单独比较两种加载方式的输出。四组都通过时，`base`、`flow`、`box` 和 `commands` 后面都会显示 `OK`。
- 在保留完整 Git 历史的仓库里运行 `npm run proof`，可以检查我们分别接入五个插件时改了哪些文件。每个插件都有两次独立提交，分别对应方式 A 和方式 B。

[final](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/final) 是 Lab1 原版，[p2](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/p2) 是第二阶段的课程交付版。我们在交付后才加入本页的演示、`titles` 示例插件、对矩形和文字位置的保护，以及更严格的插件注册检查。复现本页操作时请使用 `feat/phase2-svg` 分支。

[课程验收报告与设计决策](README.md) · [代码规模与复杂度](../docs/metrics/README.md) · [项目首页与 SVG 支持范围](../README.md)
