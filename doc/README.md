# SVG 编辑器 · Phase 2 迭代报告

[原 GitHub 仓库](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor) · Phase 1 标签为 `final`，本阶段交付标签为 `p2`。

**第一次阅读可先看 [项目导读](start-here.md)。** 这里集中提供接口、决策、历史与验收证据。文中指向相对路径的链接以所在分支为准，原始交付材料可从 [p2 快照](https://github.com/POWERRRRRRRR/advanced-software-development-lab1-svg-editor/tree/p2/doc) 阅读。

本阶段把“给已有编辑器增加一项能力”拆成两个可复查的实验。先在 VS Code 里实现 SVG 导航，再让自己的 CLI 成为可以装载插件的宿主。[原版报告](phase1.md) 和 [Phase 1 原题](../phase_cli_1.md) 保留用于对照。

## 先运行一次

要求 Node.js 22.13+，推荐 24。在仓库根目录执行以下命令。

```sh
npm ci
npm run check
npm run proof
npm run cli
```

在终端中逐行输入以下内容。也可用 `npm run preview` 启动同一编辑器并打开它打印的本地预览地址。

```text
init
create box n1 120 100 160 60 "开始"
set n1 label "准备发布"
stats
save demo.svg
set n1 fill #f5a623
tree
undo
tree
dir
```

第一个 tree 中，根、g#n1 和矩形行有星号，文字行没有。第二个 tree 回到保存点，只剩 (box) 类型标注。stats 显示两个叶子和一个容器。dir 列出启动位置，输入 Ctrl-C 退出。

## A · 在 VS Code 中做插件

[启动、责任边界、Decorator 与 Adapter 分析、Phase 1 复用取舍及完整截图](vscode.md) · [示例](../vscode/demo/example.svg) · [扩展入口](../vscode/src/extension.ts)

先在无插件实例观察到空大纲。按 F5 启动开发宿主后，文件右侧出现 []，同后缀目录和普通文本无标记。未命名的 text 保留原名，点击 rect#start 跳至第 3 行。对照 [编辑](images/edit.png)、[XML 不完整](images/broken.png) 和 [恢复](images/recover.png)。

![开发宿主中点击 rect#start](images/go.png)

## B · 从固定工厂到插件宿主

[重构前的 PlantUML](engineering/before.puml) · [重构后的 PlantUML](engineering/after.puml) · [Git 指标及计算方法](../docs/metrics/README.md) · [开发记录](engineering/phase2.md)

原来 CommandFactory 直接构造命令，ShapeFactory 同时保存图形定义和构造规则。现在 [Builtins](../src/bootstrap/Builtins.ts) 组装必备能力，两座工厂只查表。创建和 SVG 读回共享同一座 ShapeFactory。可选包只从 [Public.ts](../src/application/Public.ts) 引用宿主的公共类型和领域对象。架构测试约束核心依赖方向、包之间的隔离和动态导入位置。

### 扩展点清单

接口见 [ShapeProvider](../src/domain/ShapeProvider.ts)、[Command](../src/application/Command.ts) 和 [Extensions](../src/application/Extensions.ts)。注册时 [Activation.install](../src/bootstrap/Activation.ts) 委托 [RegistrationBatch](../src/bootstrap/RegistrationBatch.ts) 检查类别、名称、必要方法和语法元数据。错误以 `error: plugin failed to activate` 报出并丢弃整个批次。下表列出调用期行为。

| 接口和职责                                             | 调用位置                                                                                                                                                                | 实现                                                                                                                               | 未加载或违规                                                                                                                                  |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| ShapeProvider 创建、读回、提供语法                     | [ShapeFactory.ts](../src/domain/ShapeFactory.ts) 的 fromArguments、fromAttributes，分别由 CreateCommand.apply 和 SvgCodec.decode 调用                                   | Primitive 六个实例对应 rect、circle、ellipse、line、text、g，另有 [BoxProvider](../src/plugins/box/BoxProvider.ts)                 | 缺少新类型时 create 报 unknown shape type，未知 data-kind 使用原标签。返回的 id、kind、父级或 SVG 标签不符报 invalid shape 或 invalid element |
| Command 执行用例，CommandDefinition 构造实例并提供帮助 | [CommandFactory.create](../src/application/CommandFactory.ts) 查表，[CliController.execute](../src/adapters/cli/CliController.ts) 调 execute，Builtins.syntax 汇总 help | 原 19 条命令、后加的 clear、[StatsCommand](../src/plugins/stats/StatsCommand.ts) 和 [DirCommand](../src/plugins/dir/DirCommand.ts) | 禁用后移出 help 并报 unknown command。缺 execute 报 invalid command，参数不符报 invalid arguments                                             |
| AttributeHandler 处理领域属性                          | [SetCommand.apply](../src/application/commands/SetCommand.ts) 调 handles 和 apply                                                                                       | [BoxAttributes](../src/plugins/box/BoxAttributes.ts) 注册为 box-attributes                                                         | 未命中回到 Shape.set 和具体图形白名单。多命中报 ambiguous attribute，缺少结果摘要报 invalid attribute result，异常丢弃草稿                    |
| TreeDecorator 为一棵树准备行标签                       | [TreePresenter.tree](../src/adapters/cli/TreePresenter.ts) 调 prepare，再由 suffix 给根、子树标题及各行拼接                                                             | [BoxTag](../src/plugins/box-tag/BoxTag.ts)、[ModifiedStar](../src/plugins/modified-star/ModifiedStar.ts)                           | 空注册表输出原树。标签须返回单行字符串，空串不占位，多行或非字符串报 invalid tree tag                                                         |

### 同一批包的两种装配

```sh
node dist/bootstrap/Main.js --code
node dist/bootstrap/Main.js --config plugins.config.json
node dist/bootstrap/Main.js --config examples/box.config.json
node dist/bootstrap/Main.js --builtin
node dist/bootstrap/Main.js --baseline
```

- A 的 [CodePlugins.install](../src/bootstrap/CodePlugins.ts) 明确给出包、顺序和类型化导入函数。只在装配根接线，构建时可发现接口类型错误。单个导入的求值放在加载器的错误边界内。
- B 默认读取仓库根的 [plugins.config.json](../plugins.config.json)。也可指定其他配置。相对路径以配置所在目录为准。[PluginResolver](../src/bootstrap/PluginResolver.ts) 负责解析入口。Node 包名通过 createRequire(config).resolve 解析，再用文件 URL 动态导入。目录包用 package.json 的 main，缺省 index.js。开发命令 tsx 优先选 source，编译版指向 dist，两者使用同一份 TypeScript。保留仓库目录结构运行。新增纯 JS 包无需改动构建。
- `--builtin` 仅加载内置命令和六种图形，包括维护版本的 clear。`--baseline` 使用相同的重构后实现，关闭可选插件、clear 并使用原版启动标识 0.1.0，便于直接比较完整字节流。该模式不调用旧二进制，也不改写结果。
- [box.config.json](../examples/box.config.json) 仅装载 box 和类型标签，便于按 §6.1 B 演示。全量配置另显示未保存星号。原版的树行间隔和显式 stroke=black 保留，和题面排版示意有差别。

在根目录中可使用如下配置。options 对象原样作为 activate 的第二个参数，省略时传空对象。示例中的统计命令无需选项。enabled 默认为 true，false 时不会解析模块。

```json
{
  "plugins": [
    { "module": "./src/plugins/stats", "options": {} },
    { "module": "./src/plugins/dir", "enabled": false }
  ]
}
```

包默认导出带 activate 的对象。它通过 ctx.register(类别, 名称, 实例或命令定义) 暂存扩展。package.json 的 contributes 按 shapes、commands、attributes、decorators 列出名称数组，缺省类为空。可对比 [box 清单](../src/plugins/box/package.json) 与 [注册代码](../src/plugins/box/index.ts)。配置只加载可信代码，插件与宿主运行在同一进程，注册回滚不能撤销第三方代码自行触发的外部 IO。

### dir 的适配器与 stats 的访问顺序

[DirCommand](../src/plugins/dir/DirCommand.ts) 是客户，只依赖 [Directory](../src/plugins/dir/Directory.ts) 的 cwd 和 list。它负责参数、排序、格式及错误语义。[NodeDirectory](../src/plugins/dir/NodeDirectory.ts) 是对象适配器，调用被适配的 process.cwd 与 fs.promises.readdir，将 Dirent 映射成 name 和 directory。只保留直接目录与普通文件，含隐藏项，跳过链接及其他特殊项，不跟随目标。命令先列目录，再列文件，各组按 UTF-16 升序，不依赖系统区域设置。按正文要求标记后两个空格。空目录输出 `(empty directory)`，读取失败输出 `error: cannot read directory: <path>`。文档路径和进程目录独立。[替身及真实目录测试](../tests/dir.test.ts) 同时检查历史、路径、版本号与内容。

StatsCommand 调用 SvgDocument.elements，按当前子节点顺序深度优先，跳过画布，isContainer 为真时只记容器，叶子使用 Map 保留首次出现的类型顺序。两个查询命令均不进入编辑历史。[独立测试](../tests/stats.test.ts) 和 [综合输入](transcript/commands.txt) 分别检查基础语义和复合图形内部计数。

## 关键决策

### ADR-P2-01 · 属性分派与事务

handles 只能收到冻结的 id、tag、kind 视图和属性名。按注册顺序询问全部处理器，只允许唯一命中，避免新增包静默覆盖旧语义。apply 收到草稿里的 Shape，BoxAttributes 通过 Box.part 获取直接部件，fill 调矩形 set，label 调文本 set。未命中才回落到原有 set，报错不会尝试第二次写入。

[EditorSession.edit](../src/application/EditorSession.ts) 先克隆当前文档，apply 成功并通过整树验证才 capture、替换并记历史。因此两处修改共享一个前后快照，单次 undo 和 redo 整体切换。异常只丢弃草稿，绑定路径、保存点、revision、撤销和重做栈均保留。代价是每次编辑需要整树快照。[冲突、部分失败、多部件和历史验证](../tests/box.test.ts)

### ADR-P2-02 · 复合图形与兼容读回

Box 继承 Group，逻辑类型为 box，SVG 元素仍为 g。按题面样例采用固定文字偏移 (20,35)，默认矩形填充 #4a90d9。部件名由容器 id 加 -rect 和 -label 派生。添加前 SvgDocument.add 检查整个子树，冲突一律拒绝。允许嵌套和整体变换，mayUngroup 禁止拆箱。直接删除或重新挂接必需部件会触发 Box.remove 拒绝，连带阻止对它们重新分组或重排。在 p2 之后的开发分支中，首次整树校验会记录两个必要部件的几何布局。整体平移或缩放会更新基准，单独改动部件位置与尺寸会使草稿校验失败。仍允许修改填色和文字，也允许移动额外加入的子节点。

保存为 `<g data-kind="box">`，内部仍是普通 SVG。SvgCodec.decode 先扫描全局 id，附加完所有子节点，再经 SvgDocument.validate 调 Box.validateParts。已装插件时缺件、错误类型或重复 id 拒绝整个读取，成功后才改变会话。未装时走 g 的内置提供器，外观和子树可继续编辑，再次保存不再保留专用标记。设计优先保证普通 SVG 可读。缺少插件时请另存一份以保留原始语义。

### ADR-P2-03 · 保存点与标签次序

init 的空画布、成功 read 或 save 的内容作为比较基准。修改后的新节点立刻标星，失败保存不移动基准。ModifiedStar 实例每次渲染按逆先序比较类型、父级、文本、排序后的属性及有序子项 id，变化向祖先和根传播。根另比较画布尺寸与顶层顺序。删除使原父级变脏，撤销回保存点星号消失。save 仍遵循 Phase 1 的历史屏障。无模块全局状态，快照比较的成本随文档大小增长。

按注册顺序用一个空格拼接非空标签。默认先 (box) 后 *，两个包互不调用。[星号状态机](../tests/modified-star.test.ts) · [独立类型标签](../tests/box-tag.test.ts)

### ADR-P2-04 · 先验证整份配置，再逐包提交

外层先校验 JSON、plugins 数组、非空 module、可选布尔 enabled 与对象 options。错误输出 `error: invalid plugin config`，仅启动内置能力。两个入口都经 PluginLoader.load 和 Activation.install 顺序等待 activate 完成，再比较排序后的类别与名称集合。暂存表在匹配后一次发布。已成功的包不会被后面的错误撤回。重复名称在当前批次和已提交表之间都检查。既有模块的求值或依赖失败与入口不存在分开处理。

| 触发条件         | stderr，均继续处理后续包                                               |
| ---------------- | ---------------------------------------------------------------------- |
| 入口不存在       | `error: plugin not found: <module>`                                    |
| 没有默认导出     | `error: plugin has no default export: <module>`                        |
| 清单与注册不一致 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| 求值或激活异常   | `error: plugin failed to activate: <name> (<reason>)`                  |
| 同类重名         | `error: duplicate registration: <category>/<name>`                     |

[加载器故障、顺序、选项透传和回滚测试](../tests/loader.test.ts)

## 验收与过程证据

VS Code 实践在 cdcc3e8。四个接口和兼容测试在 0d67ea3，第一版指标在 8e43391。每组 A/B 从同一个父提交分别接入，再合并。A 只改动一个已有运行文件 CodePlugins.ts，B 只改 plugins.config.json。两边新增相同的插件目录、同名独立测试和工程记录。首次 stats 额外加入公共测试夹具 tests/Host.ts。这十次接入都没有改动根包依赖、加载器、内核和已有插件。收尾阶段另行加固模块求值错误处理，见 6a9f6f2。

| 插件包        | A 代码   | B 配置   |
| ------------- | -------- | -------- |
| stats         | 87bdb3cf | 19888dae |
| dir           | db1961bc | ead96d2f |
| box           | cb6de949 | c4533797 |
| box-tag       | efd1e17f | 6bd9ae4a |
| modified-star | a3d775b7 | c9e88cfe |

完整克隆中运行 `npm run proof`。脚本检查提交可达、共同父提交、新包原先不存在、两侧包内容相同以及每个提交的文件白名单。以 box 为例，最后一条命令应无输出。

```sh
git diff --name-status cb6de949^ cb6de949
git diff --name-status c4533797^ c4533797
git diff c4533797^ c4533797 -- src ':(exclude)src/plugins/box'
```

### 如何回放

`npm run check` 依次做严格类型检查、lint、格式、测试、构建和 [编译产物回放](../scripts/Replay.ts)。可单独运行 `npm run replay`。单包测试示例为 `node --import tsx --test tests/box.test.ts`。完整输入见 [transcript](transcript)，每份 txt 仅含命令和注释，active.stdout 为全量装配预期，基础兼容输出单列，保存的 SVG 也单列。对照双方都在同一个临时目录启动，比较 Buffer 和退出码。第一次输出文件在下一次回放前移除。dir 的目录内容保持固定，不在被测目录里写日志。

| 输入                                | 验收观察                                                                                                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [base](transcript/base.txt)         | §6 的 19 条命令，预置 [other.svg](../examples/other.svg)，两条故意触发的错误，预期退出 1。另与 [final 输出](transcript/base.stdout) 和 [错误流](transcript/base.stderr) 比较 |
| [flow](transcript/flow.txt)         | §6.1 A 的 14 条命令，比较 [final 输出](transcript/flow.stdout) 和 flowchart.svg                                                                                              |
| [box](transcript/box.txt)           | §6.1 B 的 12 条命令，[8 个元素](transcript/box.flowchart-box.svg)，验证撤销移动与标题、两种标签及关闭星号后 SVG 不变                                                         |
| [commands](transcript/commands.txt) | 未初始化先运行 dir，空统计、嵌套容器、6 个叶子、2 个容器及 undo → dir → redo                                                                                                 |

[基线夹具](../tests/transcript.test.ts) 由单独解包并构建的 final 产生。若需独立复核，在另一目录检出 final 并运行 npm ci、npm run build，将相同输入分别传给旧入口及当前 --baseline。保留所有输出，包括版本行。历史对比从 final 开始，包含 v0.2.1 已有的预览和 clear。

### 成本、复查与限制

[课程标签指标](../docs/metrics/delta.csv) 和 [当前分支指标](../docs/metrics/delta-current.csv) 由脚本分别生成。新增复杂度主要集中在装配校验和可选包，内核也承担事务和扩展契约的成本。这里用十个接入提交验证后续扩展的改动范围。提交差异不能替代行为验证，两者分别由 proof 和 replay 覆盖。VS Code 计数单列。

AI 协作中逐项检查了建议。直接复用图形模型会丢失匿名元素与源位置，改用保留偏移的解析事件。最初尝试整段输入 XML 无法稳定复现实测，改用逐键编辑。静态导入的求值时机早于加载器异常边界，改为在回调内加载并加入异常测试。上述内容是开发自查与自动化证据，未宣称组员独立评审。VS Code 已实测 Windows 桌面宿主，其他编辑器、超大文件及第三方插件隔离没有验证。
