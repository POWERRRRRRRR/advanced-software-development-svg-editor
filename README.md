# SVG 编辑器 · 从使用插件到设计插件

**[第一次看项目，先读这篇导读](doc/start-here.md)**　·　[课程验收报告](doc/README.md)　·　[VS Code 效果截图](doc/vscode.md)　·　[运行证据](doc/engineering/phase2.md)

假设你在画流程图。一个带标题的节点在 SVG 里由矩形和文字组成。你希望用一条命令创建它，移动时两个部件一起走，改错标题时一次撤销就能恢复。团队下次增加另一种节点时，还希望少改编辑器本身。

这就是本次作业要解决的问题。我们保留了 Lab1 的 SVG 编辑器，给它增加插件机制，同时给 VS Code 做了一个能从图形名称跳到源码的扩展。

| 课程要求                   | 当前实现                                       | 最快的验证方式                                                        |
| -------------------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| 在现有软件上开发插件       | VS Code 的 SVG 文件标记与可点击大纲            | F5 启动扩展，点 `rect#start` 跳到第 3 行                              |
| 把自己的编辑器改成插件宿主 | 四个扩展接口，分别负责图形、命令、属性和树标签 | 运行 `npm run demo`，观察标题修改和撤销                               |
| 证明别人能扩展它           | 五个独立插件，支持代码装配和配置装配           | `npm run proof` 检查十次接入提交，`npm run replay` 核对两种装配的输出 |

## 快速体验

使用 Node.js 22.13+，推荐 24。在当前分支的仓库根目录执行以下命令。

```sh
npm ci
npm run demo
```

演示会在临时目录运行真实编辑器。观察两次树形输出中的标题和星号，最后出现的 `• n1-label = "开始"` 来自一个[独立示例包](examples/titles/TitlesCommand.js)。演示结束自动清理临时文件。

想亲手画图，运行 `npm run preview`，打开终端打印的地址，再回到终端逐行输入以下命令。

```text
init
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
move n1 80 0
undo
stats
```

按 Ctrl-C 退出。只用终端可以运行 `npm run cli`。若要运行回放和全部检查，执行 `npm run check`。

> **版本说明**　当前开发分支是 `feat/phase2-svg`。[p2](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/p2) 保存课程交付版，[final](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/final) 保存 Phase 1。导读、一键演示、独立示例包和额外的部件保护在 p2 之后加入。

## 命令与约定

| 类别 | 命令                                   |
| ---- | -------------------------------------- |
| 文档 | init / read / save / canvas            |
| 编辑 | create / delete / move / scale / set   |
| 层级 | group / ungroup / addto / front / back |
| 查询 | tree / show / help / stats / dir       |
| 界面 | clear                                  |
| 历史 | undo / redo                            |

在 `svg>` 输入 `clear`（无参数）可以清理终端显示，再继续输入命令；浏览器画布、文件绑定和 undo/redo 历史保持不变。未创建画布也可用。它不重置会话或刻意清除上下键输入历史；脚本回放/输出重定向时不输出清屏控制码。旧进程不会自动加载更新，使用新增命令前请保存需要保留的作品，再重启 CLI。详见 [clear 验收报告](doc/engineering/extensions/cli-clear.md)。

输入 `help` 查看当前可用语法。[原版课程附件](phase_cli_1.md) 定义基础能力，新增插件见 [扩展点清单](doc/README.md)。

带空格参数用双引号；支持引号和反斜线转义。仅整行首个非空字符为 `#` 时是注释，`#ffffff` 等颜色保留。脚本中的错误写 stderr 并继续处理，最终退出 1；全部成功退出 0。

成功的 init/read/save/canvas 修改设立历史屏障；查询和失败命令不改变历史。失败命令保护文档、绑定路径和历史。附件要求根级容器不可 ungroup，首版遵循该规则。

## SVG 兼容范围

支持 rect/circle/ellipse/line/text/g，规定的几何和绘制属性；另外支持嵌套 translate/正等比 scale、默认 viewBox 映射、受支持行内样式和继承，以及 font-size/font-family/font-weight/text-anchor。长度支持数值及 px。

导入规范化保留当前外观和容器结构。旋转、非等比缩放、path、外部 CSS、tspan、相对长度与其他未列出的绘制特性明确报错，不静默丢弃。SVG 数字实体、中文、CDATA 和文字空白有回归验证。保存拒绝覆盖符号链接。

快照历史以可靠恢复为目标，每次编辑复制文档。实测 10000 图形的 20 次历史约增加 108 MiB 堆内存；不承诺无限历史或任意规模。结果只代表记录的本机环境。

版本变化见 [CHANGELOG.md](CHANGELOG.md)，冻结验证与已知限制见[发布记录](doc/engineering/release.md)。

## 历史与开发

- [Phase 1 的开发记录](doc/engineering/log.md) 与 [原验证报告](doc/engineering/verification.md)
- [Phase 2 的变更和复查记录](doc/engineering/phase2.md) 与 [当前检查流程](.github/workflows/ci.yml)
- [实时预览](doc/engineering/extensions/live-preview.md) 与 [清屏](doc/engineering/extensions/cli-clear.md)
- [流程图 SVG](examples/flowchart.svg) 与 [复合图形回放产物](doc/transcript/box.flowchart-box.svg)
