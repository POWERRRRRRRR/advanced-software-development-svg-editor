# 在 VS Code 中从大纲跳到 SVG 源码

## 如何运行扩展

需要 VS Code 1.100 或更高版本，以及 Node.js 22.13 或更高版本。

1. 在仓库根目录依次执行 `npm ci` 和 `npm run build:editor`。构建时，esbuild 会把 XML 解析库 `saxes` 打包进扩展。运行时，扩展通过 VS Code 提供的 API 访问编辑器和文件。
2. 用 VS Code 打开仓库根目录，按 F5，选择 **SVG · Explorer + Outline**。VS Code 会另开一个窗口，在里面加载扩展。
3. 在新窗口打开 [example.svg](../vscode/demo/example.svg)。如果看到的是图片，右键单击标签页，选择 **Reopen Editor With → Text Editor**。展开资源管理器下方的 **Outline**。

如果你还装了能显示 XML 大纲的其他扩展，建议在单独的 VS Code 配置中测试，以便区分各个扩展提供的内容。

## 我们实际看到了什么

我们在 Windows 上使用 VS Code 1.142.0 做了两次对照。两次都打开同一个文件。第一次没有加载本扩展，VS Code 将文件识别为 XML，[大纲里没有可显示的符号](images/base.png)。

第二次加载了扩展。在资源管理器中，只有 `example.svg` 文件旁边有 `[]`。目录 `folder.svg` 虽然也以 `.svg` 结尾，旁边却没有标记。普通文本文件 `notes.txt` 也没有标记。

单击大纲中的 `rect#start` 后，光标跳到第 3 行第 6 列，也就是标签名 `rect` 的开头。第 5 行的文字元素没有 ID，所以大纲里只显示 `text`。

![单击大纲里的 rect#start 后，光标位于第 3 行第 6 列](images/go.png)

接着，我们在同一个窗口里做了三次编辑，全程没有保存文件。

![左侧是大纲，右侧是源码。修改 ID、删掉闭合符号、撤销删除后，大纲随之变化。](images/outline.gif)

动图并排展示同一张截图里的大纲和源码。先看第 3 行的 ID 和左边的矩形名称，再看第 9 行末尾的 `>`。下表中的链接可以打开每一步的原图。

| 操作                               | 大纲中的变化                                          |
| ---------------------------------- | ----------------------------------------------------- |
| 把 `id="start"` 改为 `id="xstart"` | [矩形名称变为 rect#xstart](images/edit.png)           |
| 删除 `</svg>` 末尾的 `>`           | [XML 语法不完整，大纲暂时为空](images/broken.png)     |
| 按 Ctrl+Z 撤销上一步               | [原有层级和 rect#xstart 重新出现](images/recover.png) |

最后我们放弃了未保存的修改，示例文件仍然使用 `start`。要检查换行符、表情字符、多行属性、XML 实体、注释和 CDATA 对定位的影响，可以在根目录运行 `node --import tsx --test tests/outline.test.ts`。

## VS Code 和扩展分别做了什么

VS Code 启动完成后会调用扩展的 [activate 函数](../vscode/src/extension.ts)。我们在这里注册两个提供器，并把两次注册返回的 `Disposable` 对象加入 `context.subscriptions`。VS Code 停用扩展时会取消这两项注册。

**文件标记。** 资源管理器需要显示某个文件时，VS Code 会把文件的 URI 传给 `FileDecorationProvider`。我们先检查文件名后缀，再用 `workspace.fs.stat` 确认这个路径指向文件。两项都符合时，提供器返回带 `[]` 的 `FileDecoration`。如果文件已被删除或请求已取消，提供器就不返回标记。扩展只读取文件信息，不会修改文件名或文件内容。

**大纲与跳转。** 打开或编辑 SVG 文件时，VS Code 会把当前的 `TextDocument` 传给 `DocumentSymbolProvider`。因此，尚未保存的修改也能出现在大纲里。解析时，每遇到一个开始标签，我们就把它放到栈顶。遇到对应的结束标签时，再取出栈顶元素。这样既能确定父子关系，也能记录每个元素在原文中的起止位置。

我们用 `positionAt` 把 UTF-16 偏移量换算为行号和列号。每个元素有两个位置范围。`range` 包含整个元素，`selectionRange` 只包含标签名。用户单击大纲项时，VS Code 会按后者定位。假如用户还没写完 XML，提供器会返回空数组。下次编辑时，扩展会重新解析当前文本。

## 文件标记和两种设计模式的关系

**装饰器模式（Decorator）。** 经典装饰器和被包装的对象实现同一个接口。装饰器持有原对象，把请求转交给它，再添加额外行为。这里也给文件增加了显示信息，但我们没有包装文件对象，也没有实现资源管理器的接口。VS Code 分别向本扩展、Git 等来源获取标记，再统一决定显示位置。各个提供器之间无需互相调用。

**适配器模式（Adapter）。** VS Code 需要的是 `FileDecoration` 和 `DocumentSymbol`。文件系统返回的是 `FileStat`，XML 解析器提供的是元素和位置。我们实现的两个提供器负责转换这些数据。按适配器模式划分，VS Code 是调用方，提供器接口规定了调用方式，具体实现负责适配文件系统和解析器的输出。

## 为什么没有直接复用 Lab1 的 SVG 解析结果

假如两行源码各有一个没有 ID 的 `text` 元素，用户需要在大纲中看到两个 `text`，单击时还要分别跳到正确的行。Lab1 的 `SvgCodec` 在导入时会给无名元素补上 ID，并把几何变换换算成坐标。`SvgDocument` 保留处理后的图形，却没有记录它们在源码中的位置。因此，单靠这份模型无法还原原来的名字和行号。

我们沿用了 `TreePresenter` 按子节点顺序做深度优先遍历的思路。在 [Outline.ts](../vscode/src/Outline.ts) 中，我们直接解析编辑器里的原文，记录位置，保留根元素和命令行编辑器尚不支持的标签。目前每次编辑都会重新解析整份文档，我们还没有测过超大文件的响应时间。
