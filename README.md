# 高级软件开发技术 · 插件式 SVG 编辑器

[课程验收报告](doc/README.md) · [实验记录](doc/experiments.md) · [VS Code 操作截图](doc/vscode.md) · [开发记录](doc/engineering/phase2.md)

在 Lab1 里，我们用矩形和文字画流程图。要给一个节点改标题，得先找到对应的文字元素。现在，改标题只需要知道节点名。例如，输入 `set n1 label "准备发布"`，节点 `n1` 的标题就会变成“准备发布”，矩形的颜色、位置和大小都不变。

![保存“开始”后，改名只影响文字。撤销后标题恢复，未保存标记消失。](doc/images/label-undo.gif)

上图把编辑器导出的图形和 `tree` 输出放在一起。看最后两行，改名时只有文字行多了星号。下文的 [浏览器预览](#在浏览器中查看修改) 展示了改色和移动的过程。

这次作业中，我们写了一个 VS Code 扩展，还改造了原来的命令行编辑器。

- 在 VS Code 中[按 F5 启动扩展](doc/vscode.md)并打开 SVG 源码后，你可以在大纲中按名称查找图形。单击图形名称，光标就会跳到对应的标签。
- 在命令行编辑器里，我们把复合图形、图形统计、目录查询和两种结构树标记做成了五个独立插件。开发者可以在启动代码里指定插件，也可以在配置文件里选择要加载的插件。

## 下载与运行

需要 Node.js 22.13 或更高版本，推荐使用 24。要核对插件接入的提交历史，请完整克隆仓库。

```sh
git clone --branch v0.3.2 https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor.git
cd advanced-software-development-svg-editor
npm ci
npm run demo
npm run compare
```

`npm run demo` 创建并保存一个流程图节点，将标题从“开始”改为“准备发布”，再撤销修改。两次 `tree` 输出显示标题和未保存标记的变化。最后一行由独立的 [titles 插件](examples/titles/TitlesCommand.js) 输出。

`npm run compare` 核对失败命令是否影响撤销记录、两种装配方式是否产生相同结果，以及停用插件后另存文件时丢失了哪些信息。两个脚本均使用临时目录，运行结束后自动清理。[输入、输出与调用顺序](doc/experiments.md)

## 在浏览器中查看修改

运行 `npm run preview`，用浏览器打开终端里显示的本地地址。回到终端，在 `svg>` 后逐行输入以下命令。

```text
init
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
move n1 80 0
undo
stats
```

矩形先变成橙色，然后向右移动 80 个单位。执行 `undo` 后，矩形回到原来的位置，颜色仍然是橙色。一次 `undo` 只撤销最近一次编辑。想恢复原来的颜色，可以再执行一次 `undo`。

![浏览器预览实录。创建蓝色节点，改成橙色，向右移动，再撤销移动。](doc/images/live-preview.gif)

动图上方是终端里输入的命令，下方是浏览器实际显示的画布局部。每次编辑后，页面都会刷新，无需先保存文件。

按 Ctrl+C 退出。只需要命令行时，运行 `npm run cli` 即可。

## 常用命令

| 类别 | 命令                                   |
| ---- | -------------------------------------- |
| 文档 | init / read / save / canvas            |
| 编辑 | create / delete / move / scale / set   |
| 层级 | group / ungroup / addto / front / back |
| 查询 | tree / show / help / stats / dir       |
| 界面 | clear                                  |
| 历史 | undo / redo                            |

输入 `help` 可以查看当前启用的命令及其参数。我们在[原版作业](phase_cli_1.md)的基础上增加了 `clear` 和[可选插件](doc/README.md)。

### 保存与撤销历史

**保存成功会清空此前的撤销和重做记录。** 例如，先修改颜色，再执行 `save`，这时就无法用 `undo` 恢复保存前的颜色了。保存后新做的修改仍然可以撤销。

新建画布（`init`）、读入文件（`read`）或修改画布尺寸（`canvas 800 600`）成功后，编辑器也会清空历史记录。只输入 `canvas` 会显示画布尺寸，保留历史记录。命令执行失败时，文档、当前文件路径和历史记录都保持原样。

### 参数格式

- 含空格的参数要用双引号括起来。参数里可以用反斜线转义双引号和反斜线。一行中第一个非空字符是 `#` 时，编辑器会把整行当作注释。命令中的颜色值（如 `#ffffff`）可以直接输入。
- 只能对嵌套在其他容器里的普通分组执行 `ungroup`。画布最外层的分组和 `box` 都不能解组。
- `clear` 可以清空终端显示，画布、文件路径和编辑历史都不受影响。即使还没执行 `init` 也能用。运行脚本或重定向输出时，编辑器会略过清屏操作。[查看清屏测试](doc/engineering/extensions/cli-clear.md)
- 批量执行命令时，编辑器会把错误信息写到标准错误流，然后继续处理后面的命令。只要有一条命令失败，进程退出码就是 1。全部成功时退出码为 0。
- 更新代码或修改插件配置后，请先保存正在编辑的文件，再重启命令行编辑器。

## 支持的 SVG 元素和属性

编辑器支持 `rect`、`circle`、`ellipse`、`line`、`text` 和 `g`。导入时可以处理嵌套平移、正等比缩放、默认 `viewBox` 映射和部分行内样式及样式继承。文字属性包括 `font-size`、`font-family`、`font-weight` 和 `text-anchor`。长度可以写成数字或使用 `px` 单位。

导入时，编辑器会把支持的变换换算成图形坐标，并保留分组关系。如果文件里有旋转、非等比缩放、`path`、`tspan`、外部 CSS 或相对长度等不支持的内容，编辑器会报错。保存时不能覆盖符号链接。

为了支持撤销，编辑器每次修改都会复制文档。在[原版性能测试](doc/engineering/verification.md)中，一份含 10,000 个图形的文档在保留 20 次编辑记录后，堆内存用量增加了约 108 MiB。实际用量与图形数量和编辑次数有关。

## 版本与验证

[final](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/final) 是 Phase 1 交付版，[p2](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/p2) 是 Phase 2 交付版。我们在发布 `p2` 后才加入`npm run demo`、`npm run compare`、独立示例插件和对 `box` 内部位置及尺寸的保护。要复现本页示例，请检出 [v0.3.2](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/v0.3.2)。

运行 `npm run check` 可以检查代码、执行测试、构建项目并回放四组命令。要核对各个插件接入时改了哪些文件，请在完整克隆的仓库中运行 `npm run proof`。

[版本变更](CHANGELOG.md) · [发布记录](doc/engineering/release.md)

## 历史与开发

- [Phase 1 的开发记录](doc/engineering/log.md) 与 [原验证报告](doc/engineering/verification.md)
- [Phase 2 的变更和复查记录](doc/engineering/phase2.md) 与 [当前检查流程](.github/workflows/ci.yml)
- [实时预览](doc/engineering/extensions/live-preview.md) 与 [清屏](doc/engineering/extensions/cli-clear.md)
- [流程图 SVG](examples/flowchart.svg) 与 [复合图形回放产物](doc/transcript/box.flowchart-box.svg)
