# 可复算的代码指标

运行 npm run metrics -- p2 会从 Git 对象读取 final 和 p2 两个版本。开发中可传任意提交，默认 HEAD，目标列仍称 p2。提交指标所依据的版本与最后标签的源码树相同。用 git diff --exit-code -- docs/metrics 复核。需要完整历史和标签。

final.csv、p2.csv 为逐文件清单，delta.csv 汇总。仅计 src 下运行 TypeScript 源文件，bootstrap 属装配处，plugins 属插件，其余含适配器全部纳入内核，避免把搬移成本藏在分母外。VS Code 只计 vscode/src，独立列出。清单、测试、开发脚本、第三方包、编译产物不计入。内置图形实现仍计入内核。

行数含注释和空行，末尾换行不额外计一行。TypeScript AST 每个有函数体的函数、方法、构造器、访问器、箭头函数计 1，if、循环、catch、非默认 case、三元、逻辑与或及空值合并每个决策另计 1。各文件相加，声明无函数体不计。该口径用于同仓对比，不能与其他工具得分直接互换。
