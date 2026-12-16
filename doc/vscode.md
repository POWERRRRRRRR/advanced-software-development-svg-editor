# 在 VS Code 中从图形定位到源代码

## 复现 A.1 与 A.2

1. 在仓库根目录用 Node 22.13+ 执行 `npm ci`、`npm run build:editor`。构建将 saxes 打入扩展，VS Code 提供宿主 API。
2. 用 VS Code 1.100+ 打开仓库根目录，按 F5 选择「SVG · Explorer + Outline」。在新窗口打开 [example.svg](../vscode/demo/example.svg)。若看见图片，使用 Reopen Editor With → Text Editor。展开 Explorer 下的 Outline。建议用无其他 XML 符号提供器的配置验证。
3. 将 `start` 改为 `xstart`，无需保存。删除末尾闭合符，等大纲刷新，再撤销。测试 `node --import tsx --test tests/outline.test.ts` 还覆盖 CRLF、emoji、多行属性、实体、注释与 CDATA。

## 实测记录

Windows，VS Code 1.142.0，隔离配置。先在未加载扩展的窗口观察同一 XML 文件，[原生大纲提示找不到符号](images/base.png)。启用后只有文件 example.svg 带 []，对照目录 folder.svg 和 notes.txt 都没有。点击 rect#start，状态栏定位第 3 行第 6 列。未命名的 text 保持原名。

![Explorer 文件标记和 Outline 定位](images/go.png)

[编辑后大纲变为 rect#xstart](images/edit.png) → [不完整 XML 暂时清空](images/broken.png) → [撤销后同一窗口恢复](images/recover.png)。最后还原未保存编辑，示例文件未改变。

## 谁在调用谁

扩展的 [activate](../vscode/src/extension.ts) 由启动完成事件触发。两次注册返回的 Disposable 都交给 context.subscriptions，卸载时由宿主释放。Explorer 请求 URI 时，FileDecorationProvider 用 workspace.fs.stat 判断文件类型，返回 FileDecoration。只读元数据，不重命名、不写内容。VS Code 合成 Git 等来源的装饰，并决定显示位置。文件消失或取消时不返回标记。

VS Code 在打开或编辑匹配的文本时调用 DocumentSymbolProvider，传入内存中的 TextDocument。每次重新解析，按起止标签维护栈，将原文 UTF-16 偏移通过 positionAt 映射到完整 range 和标签名 selectionRange。宿主负责树展开、取消请求、刷新与点击跳转。解析失败返回空数组，下次重新建栈。

经典 Decorator 与组件共享接口，持有被包装组件并委托请求。这里同样叠加展示信息，但 provider 没有包装文件对象，也不实现 Explorer 接口。组合权在宿主，多个 provider 无需互相引用。按 Adapter 观察，宿主是客户，provider 是目标接口，实现对象把 URI、FileStat 或解析器节点转换为 FileDecoration 或 DocumentSymbol。它做接口转换，实际绘制仍由宿主执行。

## 为什么不用 CLI 的解析结果

Phase 1 的 SvgCodec 会补 id、展开变换、拒绝模型之外的元素，SvgDocument 只保留规范化后的图形，没有原文范围。将它用于导航会产生源码不存在的名字，无法可靠定位重复的匿名元素。可沿用 TreePresenter 按子节点顺序深度优先访问的思路。这里 [Outline](../vscode/src/Outline.ts) 采用保留位置的 XML 事件，保留根和未知元素，不引入编辑器的几何约束。当前每次更新全量解析，适合课程示例，超大文件没有做增量性能验证。
