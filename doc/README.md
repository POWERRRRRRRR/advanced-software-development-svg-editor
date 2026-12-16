# 高级软件开发技术 · SVG 编辑器第二阶段报告

[实验记录](experiments.md) · [GitHub 仓库](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor) · [Phase 1 报告](phase1.md) · [Phase 1 任务书](../phase_cli_1.md) · [Phase 2 交付版](https://github.com/POWERRRRRRRR/advanced-software-development-svg-editor/tree/p2/doc)

第一阶段，我们用 TypeScript 写了一个 SVG 命令行编辑器（CLI）。第二阶段，我们先为 VS Code 开发了一个 SVG 扩展，再给原来的命令行编辑器增加了插件接口。我们用五个独立插件检验这些接口能否满足作业要求。

我们检查了五对插件接入提交，核对新增插件时改动过的已有文件。随后，我们通过代码和配置文件分别装入同一组插件，比较两次运行的命令输出和 SVG 文件。

仓库中的 `final` 和 `p2` 标签分别对应两个阶段的交付版。本文介绍 `v0.3.2`。交付后增加的功能会单独注明。

相对 `p2`，本版增加了标题位置保护、注册失败检查和草稿隔离。[实验记录](experiments.md)列出了命令输入、实际输出、调用顺序和性能数据。

## 运行与验收

使用 Node.js 22.13 或更高版本，推荐使用 24。请在保留完整 Git 历史的仓库根目录依次执行以下命令。

```sh
npm ci
npm run check
npm run proof
npm run cli
```

最后一条命令会启动编辑器。若要同时查看图形，可以把最后一条换成 `npm run preview`，再用浏览器打开终端里显示的地址。

在 `svg>` 后逐行输入以下命令。示例会写入当前目录下的 `demo.svg`。如果已有同名文件，请更换保存路径。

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

这里先改标题并保存，再改背景色。第一次执行 `tree` 时，矩形、分组和画布旁边都有星号。文字旁边没有星号，因为保存后没有再改过标题。执行 `undo` 撤销改色后，第二次 `tree` 的输出中仍有 `(box)`，所有星号都已消失。

![保存“准备发布”后只改填充色，矩形、分组和画布带星号。撤销后矩形恢复蓝色。](images/fill-undo.gif)

图中每一步都配有对应的 `tree` 输出。对照[只改标题的实验](experiments.md)，可以看出星号标记的是哪一部分发生了变化。

`stats` 应显示一个矩形、一个文字元素和一个容器。`dir` 应列出启动编辑器时所在目录的内容。按 Ctrl+C 退出。

## A. VS Code 扩展

我们在两个独立的 VS Code 窗口里打开[同一份 SVG 文件](../vscode/demo/example.svg)。未加载扩展时，[大纲中没有符号](images/base.png)。加载扩展后，只有 `example.svg` 旁边出现了 `[]`，同样以 `.svg` 结尾的目录和普通文本文件都没有标记。

在大纲里单击 `rect#start`，光标会跳到第 3 行。对于没有 ID 的元素，大纲只显示标签名，例如 `text`。

![在大纲中单击 rect#start 后的源码位置](images/go.png)

我们还检查了[修改 ID](images/edit.png)、[删除闭合符号](images/broken.png)和[撤销删除](images/recover.png)后的效果。[扩展说明](vscode.md)包含安装与启动步骤、设计模式分析，以及我们没有直接复用原有图形模型的原因。[扩展入口](../vscode/src/extension.ts)中可以看到两项功能的注册过程。

## B. 命令行编辑器的重构

在原版中，`CommandFactory` 直接创建各类命令，`ShapeFactory` 定义了六种图形的参数和构造方法。增加新命令或新图形时，开发者需要修改相应的工厂。

重构后，我们在 [Builtins](../src/bootstrap/Builtins.ts) 中注册内置命令和图形。`CommandFactory` 按命令名查表，`ShapeFactory` 按图形类型查表。无论用户用 `create` 新建图形，还是用 `read` 打开文件，编辑器都通过同一个 `ShapeFactory` 查找对应的图形类型。

可选插件通过 [Public.ts](../src/application/Public.ts) 引用编辑器公开的接口和领域对象。[架构测试](../tests/architecture.test.ts) 会检查内核与插件之间的依赖方向、各个插件的导入路径和动态导入的位置。

[重构前的模块依赖图](engineering/before.puml) · [重构后的模块依赖图](engineering/after.puml) · [开发记录](engineering/phase2.md)

### 四个扩展点

接口定义见 [ShapeProvider.ts](../src/domain/ShapeProvider.ts)、[Command.ts](../src/application/Command.ts) 和 [Extensions.ts](../src/application/Extensions.ts)。插件激活时，[Activation.install](../src/bootstrap/Activation.ts) 会创建一份[暂存表](../src/bootstrap/RegistrationBatch.ts)。注册时先检查名称、类别、必要方法和命令语法。只有整个插件通过校验，编辑器才会使用其中的注册项。

#### 1. ShapeProvider 负责创建图形和读取 SVG 元素

- **调用位置**　`CreateCommand.apply` 调用 [ShapeFactory.fromArguments](../src/domain/ShapeFactory.ts) 处理命令行参数。`SvgCodec.decode` 调用同一文件中的 `fromAttributes` 处理 SVG 属性。
- **实现**　我们用六个 `Primitive` 实例分别处理 `rect`、`circle`、`ellipse`、`line`、`text` 和 `g`。[BoxProvider](../src/plugins/box/BoxProvider.ts) 另外支持带标题的矩形框。
- **默认行为与错误**　未加载 `box` 时，`create box` 会报 `unknown shape type`。读取文件时，编辑器按原来的 SVG 标签处理无法识别的 `data-kind`。如果提供器返回了错误的 ID、图形类型、父节点或 SVG 标签，工厂会报 `invalid shape` 或 `invalid element`。

#### 2. Command 定义一条命令如何执行

- **调用位置**　[CommandFactory.create](../src/application/CommandFactory.ts) 根据命令名查找 `CommandDefinition` 并创建实例。[CliController.execute](../src/adapters/cli/CliController.ts) 调用实例的 `execute` 方法。`Builtins.syntax` 从注册表中读取 `help` 所需的语法说明。
- **实现**　原版有 19 条命令。后来我们增加了 `clear`，并分别用 [StatsCommand](../src/plugins/stats/StatsCommand.ts) 和 [DirCommand](../src/plugins/dir/DirCommand.ts) 实现两个可选命令。
- **默认行为与错误**　未加载的命令不会出现在 `help` 中，执行时会报 `unknown command`。命令实例缺少 `execute` 方法时会报 `invalid command`。参数个数不符合要求时会报 `invalid arguments`。

#### 3. AttributeHandler 定义某类图形的属性如何修改

- **调用位置**　[SetCommand.apply](../src/application/commands/SetCommand.ts) 会检查各个处理器的 `handles` 返回值。只有一个处理器符合条件时，才会调用它的 `apply` 方法。
- **实现**　[BoxAttributes](../src/plugins/box/BoxAttributes.ts) 的注册名是 `box-attributes`。用户设置 `fill` 时，插件修改矩形的填充色。用户设置 `label` 时，插件修改文字元素的内容。
- **默认行为与错误**　没有处理器支持该属性时，编辑器按 `Shape.set` 和具体图形原有的规则处理。图形不支持该属性时会报 `unknown attribute`。多个处理器都支持时会报 `ambiguous attribute`。`handles` 必须返回布尔值，否则报 `invalid attribute match`。修改摘要必须是字符串，可选的撤销提示也必须是字符串，否则报 `invalid attribute result`。如果处理器执行失败，编辑器会放弃本次修改。

#### 4. TreeDecorator 给结构树的每一行添加标记

- **调用位置**　[TreePresenter.tree](../src/adapters/cli/TreePresenter.ts) 先调用 `prepare`，再用局部函数 `suffix` 拼接画布、分组和图形的行尾标记。查看子树时也会处理子树的第一行。
- **实现**　[BoxTag](../src/plugins/box-tag/BoxTag.ts) 标注复合图形类型，[ModifiedStar](../src/plugins/modified-star/ModifiedStar.ts) 标出与上次保存时不同的内容。
- **默认行为与错误**　不加载这两个插件时，结构树与原版相同。插件返回空字符串时，行尾不增加空格。`prepare` 没有返回函数、标签含换行符或标签类型不是字符串时，编辑器会报 `invalid tree tag`。

### 两种插件加载方式

先执行 `npm run build`。下面每一行都会启动一次编辑器，按 Ctrl+C 退出后再运行下一行。

```sh
node dist/bootstrap/Main.js --code
node dist/bootstrap/Main.js --config plugins.config.json
node dist/bootstrap/Main.js --config examples/box.config.json
node dist/bootstrap/Main.js --builtin
node dist/bootstrap/Main.js --baseline
```

**方式 A 由开发者在代码中指定插件。** 我们在 [CodePlugins.install](../src/bootstrap/CodePlugins.ts) 里列出插件和加载顺序。新增插件时，只需要在这个文件里补充导入和加载代码，然后重新构建。TypeScript 编译器会检查接口类型。实际导入模块时，加载器会捕获异常，因此单个插件加载失败后仍能继续加载下一个。

**方式 B 由使用者在配置里选择插件。** 默认配置是仓库根目录的 [plugins.config.json](../plugins.config.json)。也可以用 `--config` 指定其他文件。例如，[box.config.json](../examples/box.config.json) 只启用复合图形和类型标记，适合复现原题 §6.1 的版本 B。默认配置还会显示未保存的星号。结构树沿用原版的行间距和 `stroke=black`，与题面示意图的排版略有不同。

另外两个选项用于兼容性测试。`--builtin` 保留六种内置图形和全部内置命令，包括 `clear`。`--baseline` 还会关闭 `clear`，并显示原版启动标识 `0.1.0`。这两种模式都运行重构后的代码。比较输出时，我们保留了版本行和全部错误信息。

### 如何写配置文件

下面的配置启用 `stats`，禁用 `dir`。如果要直接使用这个例子，请将配置文件放在仓库根目录，因为插件的相对路径从配置文件所在目录算起。

```json
{
  "plugins": [
    { "module": "./src/plugins/stats", "options": {} },
    { "module": "./src/plugins/dir", "enabled": false }
  ]
}
```

`enabled` 默认为 `true`。如果设为 `false`，加载器会跳过这个模块。加载器把 `options` 原样传给 `activate` 的第二个参数。省略 `options` 时传入空对象。

[PluginResolver](../src/bootstrap/PluginResolver.ts) 根据 `module` 的写法定位插件。对于 Node 包名，它调用 `createRequire(config).resolve`，再通过文件 URL 动态导入。对于本地目录，它读取 `package.json` 中的 `main`，没有指定时使用 `index.js`。用 `tsx` 运行源码时，优先使用 `source`。本项目各插件的 `main` 指向 `dist` 下的编译文件，因此编译后也要保留仓库的目录结构。加载独立的 JavaScript 插件时，无需修改构建脚本。

每个插件默认导出一个带 `activate` 方法的对象。开发者在 `package.json` 的 `contributes` 中，按 `shapes`、`commands`、`attributes` 和 `decorators` 四类列出注册名。省略某一类，表示该类下没有注册项。在 `activate` 中调用 `ctx.register(类别, 名称, 实例或命令定义)` 时，名称必须和清单一致。可以对照阅读 [box 的清单](../src/plugins/box/package.json) 和 [注册代码](../src/plugins/box/index.ts)。

插件与编辑器运行在同一个进程里。注册失败时，编辑器可以丢弃暂存的注册项，但无法撤销插件自行发起的文件写入等操作。请只加载可信的插件。

### dir 和 stats 如何获取数据

在 `dir` 的实现中，[DirCommand](../src/plugins/dir/DirCommand.ts) 是适配器模式的调用方。它只使用 [Directory](../src/plugins/dir/Directory.ts) 接口的 `cwd` 和 `list` 方法，负责检查参数、排序和组织输出。[NodeDirectory](../src/plugins/dir/NodeDirectory.ts) 是适配器。它调用 Node.js 的 `process.cwd` 和 `fs.promises.readdir`，再把 `Dirent` 转换成命令需要的文件名和目录标志。

`dir` 列出进程当前工作目录下的直接子项。读入或保存 SVG 文件不会改变这个目录。输出包括隐藏项，跳过符号链接和特殊文件。目录排在文件前面，每组按名称的 UTF-16 编码顺序排列。标记与名称之间有两个空格。如果目录为空，输出 `(empty directory)`。读取失败时，输出 `error: cannot read directory: <path>`。[目录测试](../tests/dir.test.ts) 分别使用模拟数据和临时目录，检查成功与失败两种情况下的文档内容、文件路径、版本号和撤销记录。

`stats` 调用 `SvgDocument.elements`，按子节点的当前顺序做深度优先遍历。统计从画布的子节点开始。`isContainer` 为真时只增加容器数，其余图形按类型计数。我们用 `Map` 保留各种图形首次出现的顺序。两个查询命令都不会增加撤销记录。[统计测试](../tests/stats.test.ts) 检查空画布和遍历顺序，[综合示例](transcript/commands.txt) 还包含复合图形内部的矩形和文字。

## 设计决策

### ADR-P2-01　属性修改的事务边界与撤销粒度

我们让每条 `set` 命令只产生一条编辑记录。即使属性处理器改了两个部件，用户也只需执行一次 `undo` 就能同时恢复它们。`redo` 同样会重做整次修改。

[EditorSession.edit](../src/application/EditorSession.ts) 先复制当前文档。`SetCommand` 按注册顺序调用每个处理器的 `handles` 方法。这一步只传入属性名和包含 `id`、`tag`、`kind` 的只读对象，处理器无法通过这些参数修改图形。

只有一个处理器符合条件时，`SetCommand` 才把副本中的图形传给它。以 `set n1 label "处理数据"` 为例，`BoxAttributes` 用 `Box.part` 找到 `n1-label`，再修改文字。如果两个处理器都符合条件，编辑器会拒绝修改，避免插件的加载顺序影响结果。只有在没有处理器符合条件时，编辑器才会按原有属性规则处理。

处理器中途报错时，编辑器会丢弃草稿，保留原文档、文件路径、保存点、版本号和撤销及重做记录。[查看多部件修改、冲突和回滚测试](../tests/box.test.ts)

**插件引用与快照隔离。** 在 `p2` 中，编辑器会直接把草稿作为当前文档。假如插件保留了刚才修改的图形，稍后把蓝色改成红色，这次变化既没有对应的命令，也不会更新版本号，甚至可能改掉撤销时要恢复的内容。

在后续版本中，`create` 会把提供器创建的图形加入草稿，`set` 在命中属性处理器时会把草稿中的图形交给插件。这两种情况下，编辑器在检查草稿后多复制一次整棵树。当前文档和历史记录共用新的快照，插件手里只剩草稿。普通移动或未命中处理器的属性修改仍然只复制一次。插件提供的图形也必须正确实现深复制。这个设计不能隔离插件自身的文件操作。[验证快照和返回值](../tests/contracts.test.ts)

### ADR-P2-02　缺少 box 插件时的兼容读取

我们把 `box` 保存成普通的 SVG 分组，例如 `<g id="n1" data-kind="box">`。分组里仍然是标准的矩形和文字元素。

- **安装了插件。** 编辑器根据 `data-kind` 恢复 `Box`。`SvgCodec.decode` 会先检查整个文件有无重复 ID。组装完所有子节点后，`SvgDocument.validate` 会调用 `Box.validateParts` 检查矩形和文字。只要 ID 重复、缺少必要部件或部件类型不对，整次读取就会失败，原来的文档保持不变。
- **没有安装插件。** 编辑器按普通分组 `g` 读取。用户仍然可以编辑矩形和文字，但再次保存时会丢失 `data-kind="box"` 标记。要保留以后按 `box` 编辑的能力，请另存为新文件，并保留原件。

创建 `n1` 时，插件会给矩形和文字分别分配 `n1-rect` 和 `n1-label` 两个 ID。矩形默认填充色为 `#4a90d9`，文字起点在矩形左上角向右 20、向下 35 个单位的位置。`SvgDocument.add` 会在插入前检查整个子树的 ID。发现冲突时，分组和部件都不会写入文档。

`Box` 继承 `Group`，因此用户可以嵌套、移动和缩放整个节点。我们禁止对 `box` 执行 `ungroup`，也禁止单独删除、移出、重新分组或重排必要部件。

发布 `p2` 后，我们又限制了单独修改必要部件位置和尺寸的操作。导入文件时，编辑器会记录文件中的实际布局，避免用默认偏移量重排文字。用户仍然可以整体移动或缩放节点、修改填色和标题，也可以移动后来加进分组的其他图形。

如果文件把 `data-kind="box"` 写在 `rect` 上，已启用的插件要求 `g`，编辑器会报告 `invalid element: box`。当插件缺席时，编辑器仍按原始标签读取。这样可以区分两种情况，即编辑器不认识扩展类型，或编辑器认识这种类型，但文件不符合约定。

### ADR-P2-03　未保存标记与祖先节点

新建画布后，新增的图形旁边会立即出现星号。成功读入或保存文件后，编辑器会把当时的文档留作比较，之后只标出与这份文档有差异的内容。**如果保存失败，未保存的修改仍然带星号。**

例如，用户改了标题，文字、所属分组和画布旁边都会出现星号，矩形旁边没有星号。撤销这次修改后，如果内容与保存时相同，星号就会消失。删除一个已保存的图形后，原分组里少了一个子节点，所以这个分组和它的上级都会带星号。

`ModifiedStar` 每次显示结构树时都先比较子节点，再比较父节点。比较项包括类型、父节点、文本、排好序的属性和按原顺序排列的子节点 ID。对画布还要比较宽高和顶层节点顺序。每个插件实例各自记录结果，不同会话之间不会共用这些数据。图形越多，每次比较耗时越长。

同一行有多个标记时，编辑器按插件注册顺序显示它们，两个标记之间留一个空格。默认顺序是 `(box) *`。两个插件分别生成各自的标记。[查看星号测试](../tests/modified-star.test.ts) · [查看类型标记测试](../tests/box-tag.test.ts)

### ADR-P2-04　插件注册失败与批次回滚

我们先校验整份配置，再逐个加载插件。配置必须是合法的 JSON，其中 `plugins` 必须是数组。每项的 `module` 必须是非空字符串。如果写了 `enabled` 和 `options`，它们必须分别是布尔值和对象。配置有误时，编辑器会输出 `error: invalid plugin config`，并只加载内置功能。

对于合法配置，`PluginLoader.load` 和 `Activation.install` 会按顺序加载各个插件。每个插件都有独立的暂存表。激活结束后，编辑器会把实际注册的类别和名称与清单一一核对，顺序不影响比较结果。注册名既不能与同一插件内的其他同类注册项重复，也不能与之前已经生效的同类注册项重复。

如果某个插件加载失败，编辑器会丢弃这个插件的全部暂存项，然后继续加载下一个。已经加载的插件仍可使用。下表列出了标准错误流中的提示。

| 触发条件         | stderr，均继续处理后续包                                               |
| ---------------- | ---------------------------------------------------------------------- |
| 入口不存在       | `error: plugin not found: <module>`                                    |
| 没有默认导出     | `error: plugin has no default export: <module>`                        |
| 清单与注册不一致 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| 求值或激活异常   | `error: plugin failed to activate: <name> (<reason>)`                  |
| 同类重名         | `error: duplicate registration: <category>/<name>`                     |

比如，一个插件的入口文件存在，但它导入的依赖缺失，此时编辑器会报告插件激活失败。只有找不到插件入口时才会报告 `plugin not found`。[查看加载顺序、配置选项和异常处理测试](../tests/loader.test.ts)

## 如何核对提交历史

我们先完成 VS Code 扩展（`cdcc3e8`），再提交四个扩展接口和兼容性测试（`0d67ea3`）。第一份代码指标见 `8e43391`。

下表每行有两个提交。我们从同一个父提交出发，分别按方式 A 和方式 B 接入同一个新插件，验证后再合并。两边新增的插件代码相同，也都增加了对应的测试和开发记录。首次接入 `stats` 时，我们还添加了供测试共用的 `tests/Host.ts`。

在已有的运行代码中，方式 A 只修改 `CodePlugins.ts`。方式 B 只修改 `plugins.config.json`。这十个提交都没有改动内核、加载器、已有插件或根目录的依赖声明。我们后来在 `6a9f6f2` 中单独修改了加载器，以处理模块导入时报错的情况。

| 插件包        | A 代码   | B 配置   |
| ------------- | -------- | -------- |
| stats         | 87bdb3cf | 19888dae |
| dir           | db1961bc | ead96d2f |
| box           | cb6de949 | c4533797 |
| box-tag       | efd1e17f | 6bd9ae4a |
| modified-star | a3d775b7 | c9e88cfe |

在完整克隆的仓库里运行 `npm run proof`。脚本会检查当前分支是否包含这些提交、每对提交是否有相同的父提交、父提交中是否尚无这个插件，以及两边新增的插件代码是否相同。脚本还会逐个核对改动的文件路径。

也可以手动检查 `box` 的两个提交。前两条命令会列出改动的文件。第三条命令排除了新插件目录，只检查方式 B 对其他源码的改动。预期结果为空。

```sh
git diff --name-status cb6de949^ cb6de949
git diff --name-status c4533797^ c4533797
git diff c4533797^ c4533797 -- src ':(exclude)src/plugins/box'
```

## 如何复现测试结果

`npm run check` 会依次执行 TypeScript 类型检查、ESLint 检查、格式检查、测试、构建和[命令回放](../scripts/Replay.ts)。只想测试 `box` 时，可以执行 `node --import tsx --test tests/box.test.ts`。如果已经构建项目，可以单独运行 `npm run replay`。

[回放目录](transcript)中的 `.txt` 文件只含命令和注释。`.active.stdout` 文件保存全部插件启用时的预期输出。原版输出、错误信息和生成的 SVG 各自保存在单独的文件里。

每组测试都在同一个临时目录中分别运行两种装配方式。第一次运行生成的文件会在第二次运行前移除。脚本会比较退出码，并逐字节比较标准输出、标准错误和生成的 SVG。测试 `dir` 时，我们把日志放在临时目录之外，确保两次运行读到相同的文件列表。

| 输入                                | 检查内容                                                                                                                                                                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [base](transcript/base.txt)         | 执行原题 §6 的 19 条命令。事先放入 [other.svg](../examples/other.svg)。其中一次分组会造成循环嵌套，另一次在保存文件后立即尝试撤销。两条命令都应报错，预期退出码为 1。核对 [原版输出](transcript/base.stdout) 和 [错误信息](transcript/base.stderr) |
| [flow](transcript/flow.txt)         | 执行 §6.1 版本 A 的 14 条命令。核对 [原版输出](transcript/flow.stdout) 和生成的 `flowchart.svg`                                                                                                                                                    |
| [box](transcript/box.txt)           | 执行 §6.1 版本 B 的 12 条命令。核对撤销移动、撤销标题修改和两种树形标记。关闭星号后，[含 8 个元素的 SVG](transcript/box.flowchart-box.svg) 应保持不变                                                                                              |
| [commands](transcript/commands.txt) | 先在没有画布的情况下运行 `dir`，再统计空画布和嵌套分组。最后应有 6 个图形和 2 个容器。在 `undo` 与 `redo` 之间执行 `dir` 后，仍然可以重做                                                                                                          |

[兼容性测试](../tests/transcript.test.ts)使用的预期输出来自单独构建的 `final` 版本。要独立复核，可以在另一个目录检出 `final`，执行 `npm ci` 和 `npm run build`，再把相同的基础命令分别交给原版和当前版本的 `--baseline` 模式执行。比较时请保留程序启动时显示版本号的那一行。

## 重构成本与验证范围

我们用脚本分别生成了 [final 与 p2 的对比](../docs/metrics/delta.csv) 和 [final 与当前分支的对比](../docs/metrics/delta-current.csv)。两份统计都包含 `final` 之后新增的实时预览和 `clear`。我们另行统计 VS Code 扩展的代码量。[查看指标定义与计算方法](../docs/metrics/README.md)与原版相比，新增的判断主要集中在插件加载、注册校验和各个可选插件中。

开发时，我们对 AI 提出的方案做了三项具体检查。

- **复用原有解析器。** 检查 `SvgDocument` 后，我们发现它没有记录元素在源文件中的位置，而且导入时会给匿名元素补 ID。因此，VS Code 扩展直接解析原文。
- **验证大纲刷新。** 第一次整段输入 XML 时，测试窗口里的文本与预期不符。我们重新打开示例，改为逐键修改 ID、删除闭合符号并撤销。报告中的截图取自第二次测试。
- **隔离插件错误。** 最初我们在文件顶部静态导入插件。如果模块在导入时就抛出异常，加载器还没开始执行，无法继续加载其他插件。我们把导入操作移到加载器调用的函数中，并增加了对应的回归测试。

以上结论来自开发自查和自动化测试。我们只在 Windows 桌面版 VS Code 中验证了扩展，尚未测试其他编辑器或超大 SVG 文件。上述记录不包含独立人工评审。
