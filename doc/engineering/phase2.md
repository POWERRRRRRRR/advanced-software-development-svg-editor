# Phase 2 工程记录

## P2-00 · 可移植回归

在 Windows 的 dae9a59 上复现 68/71。路径层检查使用了固定的正斜线，权限断言假设系统支持 POSIX 0640，创建文件软链接需要本机没有的权限。改用平台分隔符、比较替换前后实际权限，Windows 仅在 EPERM 时用目录联接验证拒绝链接。原文件链接分支留给支持它的系统。统一源码 LF，保留原任务书和 final。未修改产品逻辑。

## P2-A · VS Code

Windows 修复后 71/71。A.1–3 的调用关系、基线观察、文件对照、跳转和异常恢复见 [实测记录](../vscode.md)。最初整段模拟输入未能可靠还原文档，改用逐键编辑和撤销复测，截图来自后一次操作。

## P2-01 · 框架与基线

§1、§3、§6。把工厂中的定义移到 Builtins，保留工厂为唯一查询入口。命令、属性、树与形状通过 Extensions 和 ShapeProvider 注入。旧测试仅调整组装，未知 box 的测试显式使用 --builtin。Windows 上从 git archive final 解包，用其锁文件 npm ci 与独立构建。19 条 §6 命令和 14 条 §6.1 A 的 stdout、stderr、退出码和 SVG 与 --baseline 完全一致。前者含两条预期错误，退出 1。原始基准保存在 doc/transcript，tests/transcript.test.ts 自动复验。tests/loader.test.ts 覆盖清单、顺序、原子回滚与故障隔离。

## P2-02a · §2.1 stats

独立包借助 elements 的先序结果统计，不检查具体容器名称。tests/stats.test.ts 检查首次出现顺序、空画布、帮助、参数和 undo/redo。tests/Host.ts 只为测试构造隔离会话。

## P2-02b · §2.2 dir

目录访问独立于 SVG，NodeDirectory 只读直接目录项并跳过特殊文件。tests/dir.test.ts 分离替身与真实目录测试。示例的 FILE 后只有一个空格，按正文明确约束，两种标记都使用两个。

## P2-03 · §3–4 复合图形

BoxProvider 参与创建及 SVG 读回，Box 维护子部件，BoxAttributes 使用会话的草稿事务。tests/box.test.ts 独立加载该包，另用未装插件的会话核对降级。冲突、先写后抛与多部件事务都使用可控替身。

## P2-04a · §5 类型标签

仅检查公开 kind，不依赖复合图形包。tests/box-tag.test.ts 用替身和未加载 box 的会话检查标签。

## P2-04b · §5 保存点

ModifiedStar 按逆先序从子节点向父节点传播变化，比较保存快照而非编辑次数。tests/modified-star.test.ts 检查重置、失败保存、子树、读回和移动。

## P2-05 · §6 工程核验

新增四组编译后回放与逐字节预期，日志位于被测目录以外。代码装配原先使用顶层静态导入，检查发现求值异常可能先于错误边界发生，改为组合根提供类型化延迟导入，在 PluginLoader.load 内求值。对该错误增加回归测试。测试中的换行预期曾误写成两个字符，按实际终端换行修正后通过。版本统一到 0.3.0。ReleaseCheck 通过 npm_execpath 调用同一 npm 并使用平台 PATH 分隔符，支持在 Windows 上选择 Node 版本。

## P2-06 · §7 交付复核

6a9f6f2 的 Windows 干净克隆在 Node 22.24.0 和 24.24.0 分别通过 87 项测试、构建、四组回放与编译后 CLI / preview 冒烟。首次 npm ci 的审计报告有 13 项告警，按 npm 给出的版本升级 fast-xml-parser、eslint、typescript-eslint、esbuild 和相关传递依赖，在线 npm audit 再查为 0。依赖变化后须以对应提交复验。指标在 docs/metrics，扩展清单、四项决策和自查记录在 [迭代报告](../README.md)。

[集成验证](../../tests/phase2.test.ts) 还通过独立进程检查非法配置后内置命令是否可用、插件报错后是否继续装载、互换标签顺序的行为和会话隔离。跨平台检查与审计以最终提交执行结果为准。

P2-07 · §4 复合图形保护。Box 在子树装配后记录原有布局，避免强制将导入文件重排为构造器默认布局。回归用例覆盖父组变换、保存读回、撤销及重做、文件绑定和额外子节点。

## P2-08 · 装配边界

PluginResolver 解析入口及清单，PluginLoader 读配置与求值，Activation 驱动激活，RegistrationBatch 负责每个包的暂存、校验和发布。若插件捕获自己的无效注册错误，仍拒绝整批。tests/loader.test.ts 覆盖这一场景。对上述文件用 ESLint 的 complexity 规则逐函数检查，p2 版本两文件最高 13，拆分后四文件最高 9。这与 metrics 按文件累加的指标口径不同。

## P2-09 · 仓库外插件演示

examples/titles 是本项目编写的独立 JavaScript 示例包。tests/external.test.ts 将它复制到仓库外，用另一工作目录启动 CLI，仅切换配置验证注册、选项、帮助、禁用和历史。npm run demo 调用真实进程并在临时目录内演示。该示例不加入默认插件列表。
