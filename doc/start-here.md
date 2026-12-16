# 第一次看这个项目

**先记住一句话。我们给 VS Code 写了一个 SVG 导航插件，又让自己写的 SVG 编辑器也能装插件。**

SVG 是用文本描述的矢量图。比如流程图里的一个“开始”节点，文件里可能有一个矩形、一段文字，外面还有把它们放在一起的分组。同一个节点，在写代码的人、画图的人和扩展编辑器的人眼中，各有一个问题。

| 谁在用           | 想做什么                         | 我们交付了什么                                       |
| ---------------- | -------------------------------- | ---------------------------------------------------- |
| 看 SVG 源码的人  | 找到“开始”对应的那几行           | VS Code 文件标记、可点击的大纲                       |
| 画流程图的人     | 把矩形和标题当作一个节点编辑     | 在终端创建、移动和修改 `box`，支持保存与撤销         |
| 下一个写插件的人 | 加命令或新图形，尽量少动已有代码 | 四个扩展接口、两种安装方式，以及能单独拿走的示例插件 |

这是小组作业的前两部分。第三部分的 DeepSeek Harness 插件在另一个仓库里。想先体验成果，可以直接运行第一节的演示。想接手开发，再看第三、四节。

## 1 · 用一个节点看懂编辑器

已经打开开发分支的同学直接在仓库根目录运行 `npm ci` 和 `npm run demo`。第一次下载请用下面的命令，需安装 Git 和 Node.js 22.13 以上版本，推荐 24。

```sh
git clone --branch feat/phase2-svg https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor.git
cd advanced-software-development-lab1-svg-editor
npm ci
npm run demo
```

演示会自动执行 [9 行命令](../examples/quickstart.commands)。它在临时目录保存文件，退出后自动清理。想手动试，可以用 `npm run cli -- --config examples/demo.config.json` 启动命令行编辑器（CLI）。手动运行时，`save` 会写入当前目录，请选用空闲文件名。

**先创建并保存一个节点，再改标题。** 这里的 n1 是节点名，120 和 100 是左上角坐标，160 和 60 是宽高。

```text
init
create box n1 120 100 160 60 "开始"
save step.svg
set n1 label "准备发布"
tree
```

第一次看树，重点找星号。

```text
svg (800x600) *
└── g#n1 (box) *
    ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9
    └── text#n1-label (140,135) "准备发布" *
```

`g` 是分组，`rect` 是矩形，`text` 是文字。`(box)` 表示编辑器认识这种组合。文字改过了，矩形没动，所以只有文字和它的祖先带星号。

**接着撤销，看看哪些信息留下了。**

```text
undo
tree
stats
titles
```

标题恢复为“开始”，星号全部消失，`(box)` 还在。星号记录内容和保存点之间的差异，类型标记说明节点是什么。最后两行能确认图里有一个矩形、一个文字元素和一个容器，标题已经恢复。

```text
rect: 1  text: 1  (total 2, containers 1)
• n1-label = "开始"
```

其中 `titles` 只在演示配置里启用。运行普通的 `npm run cli` 时看不到这条命令，这是验证插件可独立启停的最小实验。

## 2 · 回到源码，点一次就找到图形

用 VS Code 打开**仓库根目录**，按 F5，选择 **SVG · Explorer + Outline**。在新窗口用文本编辑器打开 [example.svg](../vscode/demo/example.svg)，展开左下角 Outline。

1. 看文件列表。只有 example.svg 旁边有 `[]`，旁边的 notes.txt 和 folder.svg 目录都没有。
2. 点 `rect#start`。光标跳到第 3 行第 6 列。没有 id 的文字节点只显示 `text`。
3. 把 `start` 改成 `begin`，大纲会跟着变化。删去最后一个闭合符号，大纲暂时清空。撤销后恢复。

[查看实际跳转截图](images/go.png) · [打开完整演示与异常恢复记录](vscode.md)

VS Code 负责画界面、检测编辑和响应点击。我们的[扩展](../vscode/src/extension.ts)告诉它哪些文件需要标记、文档里有哪些元素、每个元素在原文哪里。CLI 导入时会给无名图形补 id，又会把几何变换合并到坐标中，原文位置会丢失。因此扩展直接解析编辑器中的文本。

## 3 · 一条 set 命令背后发生了什么

Lab1 原来就能画六种图形、保存 SVG 和撤销。第二阶段的新要求是让新增功能能从外部接入。以刚才那句 `set n1 label "准备发布"` 为例，命令本身是旧功能，解释 `label` 的规则由新插件提供。

```mermaid
flowchart TD
    A["用户输入 set n1 label"] --> B["编辑器复制文档，定位 n1"]
    B --> C{"有几个处理器愿意接手？"}
    C -->|没有| D["按原图形的属性规则处理"]
    C -->|一个| E["box 插件把标题写入内部文字"]
    C -->|多个| F["拒绝本次操作，保留原文档和历史"]
    D --> G{"修改和整树校验都成功？"}
    E --> G
    G -->|是| H["提交草稿，记作一次撤销"]
    G -->|否| F
```

想顺着代码看，依次打开 [EditorSession.edit](../src/application/EditorSession.ts)、[SetCommand.apply](../src/application/commands/SetCommand.ts)、[BoxAttributes.apply](../src/plugins/box/BoxAttributes.ts)。框架负责准备草稿、提交和回滚，插件只描述标题或背景色怎么改。即使处理器改到一半抛错，原文档和重做记录也会保留。

| 扩展接口         | 它回答的问题                 | 在哪里能看到                                                                                                           |
| ---------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ShapeProvider    | 如何创建图形、从文件恢复它？ | [box](../src/plugins/box/BoxProvider.ts) 创建矩形与文字。禁用时读回为普通分组                                          |
| Command          | 用户可以输入什么命令？       | [stats](../src/plugins/stats/StatsCommand.ts) 统计图形，[dir](../src/plugins/dir/DirCommand.ts) 通过适配器列出当前目录 |
| AttributeHandler | 一个属性应该改到哪里？       | [box 的属性规则](../src/plugins/box/BoxAttributes.ts) 将 fill 交给矩形、label 交给文字                                 |
| TreeDecorator    | 树的这一行该补什么说明？     | [类型标签](../src/plugins/box-tag/BoxTag.ts) 和 [未保存星号](../src/plugins/modified-star/ModifiedStar.ts) 各自决定    |

## 4 · 怎么证明插件真的能独立工作

打开 [示例包](../examples/titles/TitlesCommand.js)。它没有导入编辑器源码。它在 [package.json](../examples/titles/package.json) 里声明命令名，激活时注册同名命令，执行时从当前文档读取所有文字。最后一行输出开头的圆点来自 [演示配置](../examples/demo.config.json) 的 prefix 选项。可以改成自己的前缀，再运行演示。

老师还要求同一批功能能用两种方式加载。A 在 [启动代码](../src/bootstrap/CodePlugins.ts) 选择插件，B 在 [配置文件](../plugins.config.json) 列出插件。两者共用同一组接口和校验规则。团队可以按下面的问题分工复核。

| 想核实什么                 | 在仓库根目录运行                | 通过时看到什么                                             |
| -------------------------- | ------------------------------- | ---------------------------------------------------------- |
| 原有功能还能用吗？         | `npm run check`                 | 类型、规范、测试、构建、回放全部成功。包含与旧版逐字节比对 |
| 两种装配有差别吗？         | 完成构建后运行 `npm run replay` | base、flow、box、commands 四行 OK                          |
| 接入插件时偷偷改了内核吗？ | 完整克隆后运行 `npm run proof`  | 五对提交分别通过路径和插件内容检查                         |

**版本边界。** [final](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/final) 是最初作业，[p2](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/p2) 是课程交付快照。当前分支另外加入了演示包、局部几何保护和更严格的注册回滚。两个历史标签都保留原样。命令行编辑器只支持课程定义的 SVG 子集，任意网页 SVG 可能含有不支持的路径或样式。

[继续看验收报告与设计决策](README.md) · [查看代码规模如何变化](../docs/metrics/README.md) · [返回项目首页](../README.md)
