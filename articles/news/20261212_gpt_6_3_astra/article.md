# GPT-6.3 Astra 发布：能看录屏、用量涨到 3 倍，日常档比 Neon 和 Claude 快省多少？

**更新日期 2026.12.12**

12 月 11 日，[OpenAI 发布 GPT-6.3 Astra](https://openai.com/zh-Hans-CN/index/introducing-gpt-6-3-astra/)，开始向 ChatGPT 和 Codex 的 Plus、Pro、Business、Enterprise 和 Edu 用户分批开放。

这次升级，Astra 能结合声音和画面看懂视频，改代码时更注意沿用项目里的写法，还能在持续模式下反复跑测试、改方案。相比官方演示里的亮点，开发者更关心的往往是两件事：和 6.2 相比哪些能力真涨了、哪些反而退了；放进日常常用的 Medium 和 High 档，它在速度和账单上相对 Gemini 4 Neon、Claude Fable 5.2、Opus 5.5 站在什么位置。

## 一、GPT-6.3 Astra 更新了什么？

### 能看录屏，也能听声音

OpenAI 给 Astra 看了一段只有一个拍摄角度的合成网球视频。模型结合击球声和球的位置，估算出球在三维空间里的飞行轨迹。

![左侧原视频上叠加了黄色球路，右侧是 Astra 重建的透视图和俯视图](assets/openai-rally.png)

图片来源：[OpenAI 网球演示](https://openai.com/index/introducing-gpt-6-3-astra/)，截图来自[财联社报道（大智慧转载）](https://www.dzh.com.cn/index/detail?mod=txs&url=%2Fwap%2Fdata%2Fnews%2Ftxs%2F2026%2F12%2F567724.json)。右上看球越网时的高度，右下看落点。

落到日常排错场景，比如用户录屏时说了一句“这里闪了一下”，可以让它回看前后几秒，顺着操作定位触发异常的步骤。如果通过 API 接入，[Responses API](https://developers.openai.com/api/docs/guides/tools-video-understanding) 已支持直接传入音频，也能配合 `video_read` 选取指定片段、逐段回听。

### 写代码、做网页

据 OpenAI 介绍，接手老项目时，6.3 更能沿用仓库既有的代码约定。碰到测试跑不起来，它也更可能先自己排查原因。

从头做网页的变化更直观。OpenAI 把 855 条网页需求分别交给 6.2 和 6.3，**在近八成的对比中，评审更喜欢 6.3 生成的页面**——不过这测的是设计偏好，页面功能能不能跑通还得看端到端测试。

![Pocket Arcade 的蓝图风格掌机拆解页，电池、主板和屏幕逐层展开](assets/openai-pocket.jpg)

图片来源：[Pocket Arcade](https://pocket.openai.chatgpt.site/)，OpenAI 发布页展示的掌机网页。滚动页面可以把零件组装起来。

![BAY 家具配置页，左侧是立体置物架，右侧可选择尺寸和颜色](assets/openai-bay.jpg)

图片来源：[BAY](https://bay.openai.chatgpt.site/)，OpenAI 发布页展示的家具商城。用户可以调整置物架的宽、高、深度和配色。

### 从三维零件到工程图

给 Astra 一个支架的三维模型，它能生成正视图、侧视图和剖面图，把尺寸和公差标在图上。

![GPT-6.3 Astra 生成的支架工程图，包括正视图、侧视图和剖面图](assets/openai-bracket.jpg)

图片来源：[OpenAI](https://openai.com/index/introducing-gpt-6-3-astra/)，官方工程制图演示。左上是输入的三维模型，右侧是 Astra 生成的图纸。

### 持续模式能让它反复试

比如迁移一个命令行工具，Astra 可以用同一批输入对照新旧程序的输出，发现差异就改代码，再跑一轮。任务有明确的验收标准，才值得让它一直试下去。

[Codex 桌面应用](https://learn.chatgpt.com/docs/long-running-work?surface=app)默认关闭持续模式。在 Settings → General 启用后，选中 Astra，点击 ∞（持续模式）图标即可开启，长时间运行可能明显增加用量。

[API 持续推理](https://developers.openai.com/api/docs/guides/persistent-reasoning)仍在 Beta 阶段，单回合最长 24 小时（排队也计入时长），且与 Medium、High、Max 等固定思考档位互斥，只能二选一。

## 二、GPT-6.3 Astra 到底有多强？

把两代 Astra 都调到 Max，[Artificial Analysis（AA）](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index) 的综合指数从 62.2 升到 64.0。拆开具体任务来看，**6.3 在 Max 档的从零建站、科研推理和专业工作进步明显，High 档写英文短篇也小幅领先；但考事实知识时，三个档位的准确率都比 6.2 降了一截。**

![两代 Astra 的十项指标对比，High 档英文写作提高 0.032 分，Max 档知识准确率下降 3.20 个百分点，幻觉率上升 4.94 个百分点](assets/astra-capabilities.png)

图片来源：作者根据 AA 的 [6.2](https://artificialanalysis.ai/models/gpt-6-2-astra) 和 [6.3](https://artificialanalysis.ai/models/gpt-6-3-astra) 分项、Vals 的[建站测试](https://www.vals.ai/benchmarks/vibe-code-v1-1-1)和[综合指数](https://www.vals.ai/benchmarks/vals_index)、[Lech Mazur 的英文短篇评测](https://github.com/lechmazur/writing)绘制。英文短篇用 High 档，其他九项用 Max 档；正文中的 AA 百分比简写为一位小数。

### 前端设计与建站，页面好看，功能也能用吗？

OpenAI 的网页评审看设计偏好，[Vibe Code Bench v1.1.1](https://www.vals.ai/benchmarks/vibe-code-v1-1-1) 则用浏览器逐项测试模型从零搭建的应用。每项功能的所有步骤都跑通才算通过。

同开 Max，平均测试通过率从 [6.2](https://www.vals.ai/models/openai_gpt-6.2-astra) 的 78.57% 升到 [6.3](https://www.vals.ai/models/openai_gpt-6.3-astra) 的 **85.22%**，提高了 6.65 个百分点。

### 软件工程，High 档改老项目仍是 6.2 领先

同开 Max，6.3 在 [Terminal-Bench 4.1](https://artificialanalysis.ai/evaluations/terminalbench-4-1) 的终端题和 [FrontierCode-AA](https://artificialanalysis.ai/evaluations/frontiercode-2-0) 的仓库改动题上都超过了 6.2。换到 High，6.3 在终端题上仍然领先，但改现有仓库时，6.2 得分更高。

[Vals 的独立评测](https://www.vals.ai/blogs/gpt-6-3-astra-evaluation)也发现，6.3 擅长跨语言迁移，按截图修复老项目里的 Bug 却更吃力。

### 写作，英文短篇的节奏更快了

[英文短篇创作榜](https://github.com/lechmazur/writing)上，两代同开 High，6.3 以 4.254 分排第一，6.2 以 4.222 分紧随其后，总分咬得很紧。再看 [50 组同题对写](https://github.com/lechmazur/writing/blob/main/reports/pair_analysis/gpt-6.3-astra-high__vs__gpt-6.2-astra-high__comparator_v2_eval_v5_astra63_vs_astra62_20261211_n50__subjective_v5_habits_range_evidence16_compact.md)，三款评审模型按正反两种顺序各评一遍，6.3 拿到 **25 胜、14 平、11 负**。

有趣的是，两代写出来的故事平均篇幅只差 7 个英文单词，节奏却截然不同：6.3 常用短段落推进情节，主角发现一条线索就立刻行动；6.2 更常把人物动机、误解和后果揉进同一个长段。不过这组题只测英文故事，中文写作手感还得另看。

### 知识与幻觉，为什么答对的题少了，幻觉率也降了？

[AA-Omniscience](https://artificialanalysis.ai/evaluations/omniscience) 用 3,000 道题考事实知识。从 6.2 换到 6.3，三个档位的准确率都下降了，幻觉率却有升有降。

- **Medium** 的准确率从 64.2% 降到 60.4%，幻觉率从 54.1% 降到 50.0%。
- **High** 的准确率从 66.3% 降到 62.8%，幻觉率从 58.1% 降到 53.0%。
- **Max** 的准确率从 68.6% 降到 65.4%，幻觉率从 59.1% 升到 64.0%。

关键在分母。**AA 只在没完全答对的题目里，统计明确答错的比例。** 部分答对和没作答的题也计入分母。

拿 High 举例，6.2 有 1,010 题没完全答对，6.3 有 1,116 题。按 AA 公布的比例折算，其中明确答错的分别是 587 题和 591 题。6.3 实际上多答错了 4 题，幻觉率却下降了 5 个多百分点，原因就在于分母变大了。

### 科研与推理，从卫星图里找出湖面结冰的日期

[Terminal-Bench-Science](https://artificialanalysis.ai/evaluations/terminal-bench-science) 里有道颇具代表性的题：让模型分析十个冬天的卫星图，逐年判断一座湖结冰和解冻的日期。冰面有时和水面一样暗，模型得自己想办法区分。

这套评测共 70 题，两代通过率从 78.1% 升到 82.9%。换成不允许调用工具的 [HLE-Diamond](https://artificialanalysis.ai/evaluations/hle-diamond)，成绩从 72.2% 升到 73.9%；在 [CritPt v2 物理难题集](https://artificialanalysis.ai/evaluations/critpt-v2?critpt-subset=hard)上，两代则分别拿到 71.5% 和 72.0%，增幅较小。

### 多模态，看长视频和看静态图是两回事

[OpenAI 的 LVBench 测试](https://openai.com/index/introducing-gpt-6-3-astra/)要求模型看完一小时左右的视频再回答问题，6.2 准确率为 89.5%，启用音视频理解的 6.3 升到 90.6%。但换成 AA 的跨学科静态图文题 [MMMU-Pro](https://artificialanalysis.ai/evaluations/mmmu-pro)，成绩却从 89.5% 略降到 88.5%。对排查录屏异常来说，真正实用的是把用户的口述和操作时间线对上，而不只是静态单图得分。

### 办公自动化，多少任务能一次做完？

[AutomationBench-AA](https://artificialanalysis.ai/evaluations/automationbench-aa) 让模型在模拟的邮件、表格和工单系统里办事，6.3 平均完成 76.2% 的任务目标，略低于 6.2 的 77.2%。由于完成部分目标就能拿分，这并不意味着它能独立交付四分之三的工作；换到要求满足全部验收条件的长文档评测 [GDP.pdf](https://artificialanalysis.ai/evaluations/gdp-pdf)，6.2 和 6.3 的整题通过率就只有 29.8% 和 31.6%。

### 专业工作，总分第一，法律分项仍不到四成

[Vals Index v2.3](https://www.vals.ai/benchmarks/vals_index) 中，6.3 以 71.74% 位列 31 款模型之首（6.2 为 66.91%）。拆看分项，金融从 68.4% 升到 72.1%，法律从 32.6% 升到 37.6%，虽然都有进步，但法律仍不到四成——总分里金融和编程权重更高，如果打算拿它做法律检索，直接看对应子项表现更有参考价值。

## 三、从 6.2 换过来，额度、速度和费用怎么变？

### 订阅里的 Astra 可用量提高到 3 倍

[OpenAI 在发布说明中明确提到](https://openai.com/zh-Hans-CN/index/introducing-gpt-6-3-astra/)，**在 ChatGPT Plus、Pro 和 Business 订阅中，GPT-6.3 Astra 的可用量是 GPT-6.2 Astra 的 3 倍。**

[Codex 官方用量表](https://developers.openai.com/codex/pricing)给出了更具体的估计。Plus 和标准 Business 用户每 5 小时可发送的本地消息，从 6.2 Astra 的 **6–50 条提高到 6.3 Astra 的 18–150 条**。这个区间不适用于 Pro。实际能发多少条，还取决于任务复杂度、云任务消耗和每周限额。

在 [ChatGPT Work](https://help.openai.com/en/articles/6825453-chatgpt-release-notes) 的模型选择器里可以找 GPT-6.3 Astra。[Codex 应用](https://developers.openai.com/codex/models)从输入框下方的模型选项切换，看到 Power 滑杆时可以进 Advanced 选档。命令行里输入 `/model` 查看。

### 105 万、87.2 万和 27.2 万，分别指什么？

[API 型号](https://developers.openai.com/api/docs/models/gpt-6.3-astra)为 `gpt-6.3-astra`。

- **105 万 Token** 是 API 总上下文，最多输入 92.2 万、输出 12.8 万。
- **87.2 万 Token** 是 Codex 可调窗口上限，默认 **27.2 万**。
- **27.2 万输入 Token** 是[API 长上下文计价](https://developers.openai.com/api/docs/guides/latest-model)门槛。单次输入超过它，整次请求都涨价，包括输出。

每百万文本 Token 的新输入、读缓存、输出沿用 6.2 的常规价，分别约 56 元、2.8 元、280 元。超过门槛后，分别约 **112 元、5.6 元、420 元**（按 1 美元约合 7 元人民币折算）。

判断是否加价，看的是**单次输入量**。即使分几十次累计读了几百万 Token，只要每次输入都没超过 27.2 万，仍按常规价算。

### 同样用 Medium，6.3 最明显的变化是等得少了

OpenAI 称，标准和快速 API 服务速度提升了 25%；6.3 支持 Fast（快速模式），但不支持 Ultrafast（极速档）。不过真实做完一件事要等多久，还得算上模型生成了多少内容、调用了几轮工具，以及构建和测试跑了多长时间。

[AA](https://artificialanalysis.ai/models/gpt-6-3-astra) 把同一版评测下的 [6.2](https://artificialanalysis.ai/models/gpt-6-2-astra) 和 6.3 按档位分开，能看到一个比单纯提速更有意思的变化。

**Medium 的综合指数只从 57.0 微升到 57.2，平均每题输入却从约 139 万降到 73 万 Token，输出也从 13,165 降到 7,939。** 按 AA 的端到端输出速率估算，推理时间从 5.8 分钟压到 2.2 分钟，单题费用从约 11.32 元降到 7.10 元，降幅达 37.3%。

换成 High，单题费用只降了 5.9%。到了 Max，综合指数从 62.2 升至 64.0，单题费用却从约 27.99 元涨到 42.92 元（涨幅 53.4%），增加的费用主要来自缓存读写。这个档位的平均输入量含缓存，从约 310 万增至 670 万 Token。订阅可用量增加、API 单价不变和单题成本上升，这三件事完全可以同时发生。

实际写代码能省多少时间？[Bug Hunt Bench 的逐轮记录](https://github.com/phuryn/bug-hunt-bench/blob/main/results/runs.csv)里，同样开 High，React 应用的平均用时从 24.6 分钟缩到 19.8 分钟，VS Code 扩展从 23.9 分钟缩到 19.1 分钟。两个项目都少等了将近 5 分钟。修复数却一降一升，分别从 34.8 降到 33.3、从 24.8 增至 26.3。两批测试的 Codex 版本和裁判也换过，这更接近升级整套工具后的体验。

## 四、和 Gemini 4 Neon、Claude Fable 5.2、Opus 5.5 比，Astra 强在哪？

### 同开 High，Astra 擅长终端任务，Fable 领先仓库改动

[AA 综合指数 v5.0.2](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index)里，四款模型各自开到最高固定档，Fable 5.2 和 Astra 只差 0.8 分。把编程任务都调到 High，结果就分开了。

| 模型 | 最高固定档 | 综合指数 | High 终端通过率 | High 仓库任务得分 |
|---|---|---:|---:|---:|
| [GPT-6.3 Astra](https://artificialanalysis.ai/models/gpt-6-3-astra) | Max | 64.0 | 64.1% | 45.0% |
| [Gemini 4 Neon](https://artificialanalysis.ai/models/gemini-4-neon) | Xhigh | 61.5 | 63.6% | 43.3% |
| [Claude Fable 5.2](https://artificialanalysis.ai/models/claude-fable-5-2) | Max | 64.8 | 60.1% | 49.1% |
| [Claude Opus 5.5](https://artificialanalysis.ai/models/claude-opus-5-5) | Max | 59.1 | 56.1% | 35.9% |

[Terminal-Bench 4.1](https://artificialanalysis.ai/evaluations/terminalbench-4-1) 的 66 道终端题要求通过全部测试，Astra 和 Neon 最接近。[FrontierCode-AA 2.0](https://artificialanalysis.ai/evaluations/frontiercode-2-0) 考的是开源仓库中的 132 项改动任务，按阻碍合并的问题和多项要求评分。Fable 拿到的 49.1% 是评测得分，不能解读成有近一半的改动被项目维护者合并。

与 [GPT-6.2 Astra](https://artificialanalysis.ai/models/gpt-6-2-astra) 同档相比，6.3 High 在终端题上从 62.1% 升到 64.1%，仓库任务却从 47.1% 降到 45.0%。经常给现有项目提改动，升级后仍值得用自己熟悉的任务试一遍。

### 从零建站、迁移代码和看截图修 Bug

[Vals AI 的独立评测](https://www.vals.ai/blogs/gpt-6-3-astra-evaluation)里，Astra 从头建站和根据截图修改现有项目的表现相差很大。

- **按需求从零建站。** 在 Vibe Code Bench v1.1.1 上，Astra Max 的平均测试通过率（85.22%）比自家 High 高出 11.1 个百分点；想一次把多个功能做齐，值得多给一点思考时间。
- **把旧工具迁到新语言。** [Vals 代码迁移榜](https://www.vals.ai/benchmarks/code-migration-v1-1)用隐藏测试检查新旧程序的行为是否一致。Astra Max 的通过率为 91.83%，比 High 高 9 个百分点。代码质量另评。
- **根据截图修已有项目的 Bug。** 在 SWE-bench Multimodal 上，Astra Max 的解决率只有 43.1%，落后于 Fable 5.2 High 的 62.3% 和 Opus 5.5 Max 的 70.2%。即使能从画面里看出异常，要找到现有工程里该改的地方，Claude 在这组题上做得更好。

[Vals 还记录了一个 ProgramBench 案例](https://www.vals.ai/blogs/gpt-6-3-astra-evaluation)。Astra 复刻搜索工具 ripgrep 时，自己用 176 个随机样本检查一类特定的搜索模式，发现并报告了 25 处与原版不一致的结果。这份代码随后通过了全部 1,992 个隐藏测试。迁移自己的工具时，最好把线上常用的命令和过去出过错的输入也拿来跑一遍，对照新旧结果。

### 只看画面，Astra 表现怎么样？

[threejseval 真人盲测](https://threejseval.com/methodology)把同一道题生成的两幅 3D 场景匿名展示，让人选出更喜欢的一幅。12 月 12 日的公开榜上，Astra High 经过 890 场对决，16 道题全部计分，Elo 为 2316，排名第一；Fable 5.2 High 排第二，但目前只有 1 道题计入成绩，两者的名次差还不足以说明稳定的胜负。

![Three.js 场景盲测的视觉偏好与单场费用](assets/threejseval.png)

图片来源：[threejseval](https://threejseval.com/ranking)（CC BY 4.0）。纵轴越高越受偏好，横轴为单场平均费用，左贵右便宜。Fable 5.2 High 计分覆盖为 1/16。

## 五、同样开 Medium 或 High，哪款模型更快、更省？

同开 Medium，Astra 在两个项目里都修得最多。到了 VS Code 扩展，最快的是 Opus，最省钱的是 Neon。**如果要坐在电脑前等结果，值得看一眼同样的时间里能修好多少问题。**

### AA 综合指数相近，跑完一题差多少钱？

![AA 四款模型同档对比，圆点为 Medium，三角形为 High，标注每题推理时间、费用和输出 Token](assets/aa-daily.png)

图片来源：[Artificial Analysis](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index)，作者按四款模型的分档数据绘制。细线连接同一模型的两个档位。同一形状的点越靠左上方，估算推理时间越短、得分越高。

**Medium 看圆点。** Astra 和 Fable 5.2 得分相差不到 1 分，每题输出却分别约为 7,900 和 4.31 万 Token，费用分别为 7.10 元和 26.62 元。Astra 估算推理只需 2.2 分钟，另外三款都在 6.7–6.8 分钟。

**High 看三角形。** Fable 5.2 反超 Astra 约 0.8 分，每题估算推理时间却多了约 11 分钟，费用也高出近 50 元。Neon 得分也接近 60，Opus 比它快 3.4 分钟、便宜约 2 元，但低了 8 分。

AA 估算的是模型推理时间。实际等编程助手交回代码，还要把查文件、编译和测试算进去。同名档位也不代表各家给了相同的计算预算。

### React 应用，Medium 档的 Astra 修得最多，High 档换成了 Neon

[Bug Hunt Bench](https://bughunt.productcompass.pm/) 给编程助手的项目，一开始测试就全绿。它得自己读源码找出预埋的问题，就地修好，不能改测试。最后由裁判对照隐藏答案盲审代码改动，只指出问题、修了一半都不计分。

这次的 [React 应用](https://github.com/phuryn/bug-hunt-bench/blob/main/results/repo2-prompt.md)里，前端和 Supabase 函数一共藏了 60 个 Bug。四款模型各跑两档，计时到助手停止，不含人工验收和后续追问。Astra 用 Codex，Neon 用 Antigravity CLI，两款 Claude 用 Claude Code，工具和设备有差异。每个档位只跑了 2–5 次，适合拿来估算等待时间。

![React 应用同档比较，左栏 Medium，右栏 High，分别列出四款模型修复数、实跑分钟、费用和累计 Token](assets/react-daily.png)

图片来源：[Bug Hunt Bench · React 用量](https://github.com/phuryn/bug-hunt-bench/blob/main/results/repo2-metrics.csv)及[逐轮成绩](https://github.com/phuryn/bug-hunt-bench/blob/main/results/runs.csv)，作者绘制。两栏共用刻度，费用按 API 标价估算。两张实跑图中，★ 标出同档修复数最高、耗时最短、费用最低或累计 Token 最少的结果。

**Medium 档，Astra 四项都领先。** 平均 10.8 分钟修好 30.7 个问题，约花 34 元，累计用量不到 700 万 Token。Opus 只比它慢了不到半分钟，却少修了 13 个。

**High 档，Neon 平均修好 35.4 个，比 Astra 多约 2 个。** 为此，每轮要多等近 8 分钟，费用也从约 66 元涨到 122 元。Astra 和 Fable 5.2 平均都跑了 19.8 分钟，Astra 多修近 10 个，累计 Token 还不到 Fable 5.2 的四分之一。

Neon High 五轮修好 32–38 个，Astra High 三轮修好 29–36 个。样本少，区间也有重叠，Neon 的领先未必稳定。

### VS Code 扩展，同开 Medium，Neon 比 Astra 省了约 14 元

[这道题](https://github.com/phuryn/bug-hunt-bench/blob/main/results/repo1-prompt.md)要检查 VS Code 和 Cursor 的侧栏扩展，扩展逻辑和前端资源里共有 45 个预埋缺陷。

![VS Code 扩展同档比较，左栏 Medium，右栏 High，分别列出四款模型修复数、实跑分钟、费用和累计 Token](assets/vscode-daily.png)

图片来源：[Bug Hunt Bench · 扩展用量](https://github.com/phuryn/bug-hunt-bench/blob/main/results/repo1-metrics.csv)及[逐轮成绩](https://github.com/phuryn/bug-hunt-bench/blob/main/results/runs.csv)，作者绘制。两个仓库的同一项指标使用相同刻度。

**Medium 档，Astra 和 Neon 都跑了 10 分钟出头。** 三轮合计，Astra 修好 64 个，Neon 修好 56 个，平均每轮差约 2.7 个。Neon 的累计 Token 只有 Astra 的一半左右，每轮省约 14 元。想更快看到结果，Opus 只需 5.8 分钟，但平均只修好 12.7 个。Fable 5.2 比 Neon 快约 3 分钟，修复数接近，费用却是 Neon 的两倍多。

**High 档，Opus 最快也最省，Astra 修得最多。** 相比 Opus，Astra 多用近 10 分钟、多花约 17 元，平均修好 26.3 个问题，是 Opus 的两倍左右。和用时接近的 Neon、Fable 5.2 相比，Astra 的累计 Token 不到两者各自的一半。

两个项目放在一起看，**High 档的选择取决于你更看重什么。** 优先看修复数，React 上 Neon 略高，扩展上 Astra 领先。优先看时间，Opus 两次都最先结束，代价是两次都修得最少。

## 六、用 API 要花多少钱，平时怎么选？

### 一轮用了 696 万 Token，为什么只花了 34 元？

React 应用里，Astra Medium 平均每轮累计约 696 万 Token，其中约 678 万是重复读取的缓存，新输入约 15 万，真正输出的只有约 2.42 万。按各项单价拆开算，**新输入 8.55 元、读缓存 18.98 元、输出 6.77 元，合计 34.30 元**。

按标准文本价格，每百万 Token 折合人民币如下。

| 模型 | 新输入（元） | 读缓存（元） | 输出（元） |
|---|---:|---:|---:|
| [GPT-6.3 Astra](https://developers.openai.com/api/docs/guides/latest-model) | 56 | 2.80 | 280 |
| [Gemini 4 Neon](https://aistudio.google.com/docs/pricing) | 21 | 1.05 | 105 |
| [Claude Fable 5.2](https://platform.claude.com/docs/en/about-claude/pricing) | 56 | 1.40 | 280 |
| [Claude Opus 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | 28 | 1.40 | 140 |

Neon 只提供隐式缓存，思考计入输出。Claude 还要看写缓存的时长，5 分钟和 1 小时两档，Fable 每百万分别约 70 元和 112 元，Opus 分别约 35 元和 56 元。

同样开 High 跑这个 React 应用，Astra 每轮约 66 元，Fable 约 196 元。两款模型的新输入和输出单价相同，但 Fable 光写入和读取缓存就各花了约 84 元，输出另花约 28 元。按 API 付费，选模型时最好拿自己的项目跑一轮，把缓存账单也算进去。

### 换模型和调档位，先做哪一个？

**还在用 6.2，优先切到 6.3 的同一档试跑。** 先拿手头熟悉的项目对照等待时间和返工量，再决定要不要升档。跨模型试用时，可以参考 [AA 标注的 Astra 默认档](https://artificialanalysis.ai/models/gpt-6-3-astra)和各家 API 文档，从 Astra、[Opus](https://platform.claude.com/docs/en/build-with-claude/effort) 的 Medium 和 [Neon](https://ai.google.dev/gemini-api/docs/thinking)、[Fable](https://platform.claude.com/docs/en/build-with-claude/effort) 的 High 起步。客户端和工作区可能另有默认设置。

- **边看边改、反复排错**，Astra 先开 Medium。遇到一闪而过的界面问题，给它录屏和复现步骤；手头只有截图、需要在老项目里定位问题，也值得试 Fable 5.2 或 Opus 5.5。
- **集中排查整个仓库**，愿意留出二十分钟左右，可以试 Astra High。预算有限又在做类似侧栏扩展的任务，Neon Medium 也值得比较；做大范围仓库改动，Fable 5.2 High 在 AA 上更强，但要给它留出更高的预算。
- **从头建站或跨语言迁移**，可以按 [Vals 的建议](https://www.vals.ai/blogs/gpt-6-3-astra-evaluation)从 High 起步。在 Vals 的 21 项可比评测里，High 有 12 项与 Max 相差不超过 2 分，建站和迁移恰好是差距较大的两项，验收要求高时再试 Max。长时间构建如果能靠测试自动判断下一步怎么改，再考虑持续模式。

整体来看，GPT-6.3 Astra 并不是每项指标都包揽第一的全能模型——静态图文、事实知识准确率和按截图修老项目都留有短板。但它把日常编码里最影响体验的等待时间和费用压了下来，叠加订阅里 3 倍的可用量，对现有 6.2 用户来说切换门槛很低。改动现有仓库时可以对照 Fable 5.2，按截图修 Bug 可以试两款 Claude。像这次的侧栏扩展，如果更在意单轮费用，Neon Medium 最省。

订阅前可以先对照 [Codex 额度说明](https://codingplan.fyi/platforms/codex/)和 [Claude Code 套餐介绍](https://codingplan.fyi/platforms/claude/)。订阅入口有 [ChatGPT / Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261212_gpt_6_3_astra) 和 [Claude Code](https://api.dreamfree.space/c/s/cpyqclaudeup/20261212_gpt_6_3_astra)。

## 附表｜四款模型各档的 Token 明细和运行次数

### AA 每题加权均值

AA 按九套评测加权，用输出量和端到端输出速率估算推理时间。输入包含多次调用和缓存，推理 Token 已计入输出。两款 Claude 沿用 AA 标注的默认回退配置（Default Fallback）。费用按人民币折算。

| 模型与档位 | 指数 | 估算推理分钟 | 单题约元 | 输入 Token | 输出 Token | 其中推理 |
|---|---:|---:|---:|---:|---:|---:|
| Astra Medium | 57.2 | 2.2 | 7.10 | 727,293 | 7,939 | 1,164 |
| Neon Medium | 54.9 | 6.8 | 13.33 | 2,941,215 | 50,000 | 23,894 |
| Fable 5.2 Medium | 56.3 | 6.7 | 26.62 | 4,269,209 | 43,131 | 20,675 |
| Opus 5.5 Medium | 48.3 | 6.8 | 17.16 | 5,116,128 | 43,817 | 20,676 |
| Astra High | 61.1 | 4.0 | 13.66 | 1,719,676 | 13,992 | 3,654 |
| Neon High | 59.8 | 12.6 | 26.20 | 6,398,282 | 90,188 | 46,280 |
| Fable 5.2 High | 61.9 | 15.3 | 63.55 | 12,943,155 | 97,841 | 58,241 |
| Opus 5.5 High | 51.8 | 9.2 | 24.25 | 7,709,241 | 60,071 | 31,561 |

### Bug Hunt Bench 单库实跑均值

[运行记录](https://github.com/phuryn/bug-hunt-bench/blob/main/results/run-notes.md)里，Opus 跑在有资源争用的笔记本上，另外三款用 Linux 云主机，各批次的裁判也有不同。Neon 的用量包含子代理，作者提示 CLI 仍可能少计。两组结果只能用来比较这些工具组合的实际表现，无法单独算出模型本身快了多少。

两张表的次数指同一仓库独立运行了几轮。累计 Token 含缓存，输出列包含在总量中。费用按 API 标价估算，不代表订阅实际扣点。

**React 应用，60 个预埋缺陷**

| 模型与档位 | 平均修复 | 实跑分钟 | 约元 | 累计 Token | 其中输出 | 次数 |
|---|---:|---:|---:|---:|---:|---:|
| Astra Medium | 30.7/60 | 10.8 | 34.30 | 6,955,030 | 24,179 | 3 |
| Neon Medium | 25.3/60 | 16.8 | 49.39 | 11,798,672 | 131,367 | 3 |
| Fable 5.2 Medium | 23.5/60 | 12.3 | 118.59 | 33,984,174 | 57,984 | 2 |
| Opus 5.5 Medium | 17.7/60 | 11.2 | 70.44 | 31,157,434 | 45,842 | 3 |
| Astra High | 33.3/60 | 19.8 | 65.75 | 13,546,894 | 41,795 | 3 |
| Neon High | 35.4/60 | 27.5 | 122.02 | 38,547,743 | 331,365 | 5 |
| Fable 5.2 High | 23.5/60 | 19.8 | 195.54 | 60,796,230 | 99,276 | 2 |
| Opus 5.5 High | 18.7/60 | 14.4 | 103.25 | 48,852,033 | 64,882 | 3 |

**VS Code 扩展，45 个预埋缺陷**

| 模型与档位 | 平均修复 | 实跑分钟 | 约元 | 累计 Token | 其中输出 | 次数 |
|---|---:|---:|---:|---:|---:|---:|
| Astra Medium | 21.3/45 | 10.2 | 43.38 | 9,865,675 | 20,320 | 3 |
| Neon Medium | 18.7/45 | 10.6 | 29.41 | 4,833,731 | 114,324 | 3 |
| Fable 5.2 Medium | 18.0/45 | 7.5 | 67.29 | 11,666,355 | 40,319 | 2 |
| Opus 5.5 Medium | 12.7/45 | 5.8 | 39.35 | 11,982,334 | 25,272 | 3 |
| Astra High | 26.3/45 | 19.1 | 69.50 | 14,489,070 | 37,536 | 3 |
| Neon High | 22.2/45 | 17.6 | 99.94 | 29,026,656 | 296,603 | 5 |
| Fable 5.2 High | 19.5/45 | 19.7 | 131.20 | 32,800,467 | 99,826 | 2 |
| Opus 5.5 High | 13.0/45 | 9.5 | 52.48 | 18,901,643 | 37,576 | 3 |
