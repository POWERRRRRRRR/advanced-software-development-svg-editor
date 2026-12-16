# SVG 编辑器 · Phase 2

[迭代报告与验收步骤](doc/README.md) · [VS Code 实测](doc/vscode.md) · [CLI 扩展配置](plugins.config.json) · [重构指标](docs/metrics/delta.csv)

这个版本在原来的 TypeScript 编辑器上加入了 VS Code 文件标记与原生大纲，以及五个可以分别启停的 CLI 插件。原课程标签 [final](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/final) 保持不变。较早版本的说明见 [Phase 1 报告](doc/phase1.md)。

## 快速开始

在仓库根目录使用 Node.js 22.13+，推荐 24。

```sh
npm ci
npm run check
npm run cli
```

试着创建一个流程节点，修改标题，再撤销。

```text
dir
init
create box n1 120 100 160 60 "开始"
set n1 label "准备发布"
tree
undo
stats
save demo.svg
```

- 切换装配方式可用 `npm run cli -- --code`，默认读取根配置。仅使用原有功能可用 `npm run cli -- --builtin`。
- 用 `npm run preview` 启动编辑器和实时 SVG 预览，在浏览器打开终端打印的本地地址。输入 clear 清屏，Ctrl-C 退出。
- 用 VS Code 打开仓库按 F5，选择 SVG · Explorer + Outline。打开 example.svg 的文本视图并点击大纲中的 rect#start。
- 完整克隆中执行 `npm run proof` 检查十次独立接入的变更范围。`npm run replay` 在构建后执行四组双装配对照。

## 命令与约定

| 类别 | 命令                                   |
| ---- | -------------------------------------- |
| 文档 | init / read / save / canvas            |
| 编辑 | create / delete / move / scale / set   |
| 层级 | group / ungroup / addto / front / back |
| 查询 | tree / show / help                     |
| 界面 | clear                                  |
| 历史 | undo / redo                            |

在 `svg>` 输入 `clear`（无参数）可以清理终端显示，再继续输入命令；浏览器画布、文件绑定和 undo/redo 历史保持不变。未创建画布也可用。它不重置会话或刻意清除上下键输入历史；脚本回放/输出重定向时不输出清屏控制码。旧进程不会自动加载更新，使用新增命令前请保存需要保留的作品，再重启 CLI。详见 [clear 验收报告](doc/engineering/extensions/cli-clear.md)。

输入 `help` 查看全部语法，完整规范见 [课程附件](phase_cli_1.md)。默认装配支持 create box、stats 和 dir。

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
