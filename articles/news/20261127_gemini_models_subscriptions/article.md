# Gemini 4 连发四款模型：Argon、Carbon、Hydrogen、Neon 怎么选，订阅又变了什么？

**更新日期 2026.11.27**

从 9 月 30 日宣布 Argon，到 11 月 18 日推出 Neon，Google 在不到两个月里连发了四款 Gemini 4 模型。一般场景下，四款模型的分工很明确：**简单常规任务用 Hydrogen，开发主力选 Neon，少数极困难的长程任务再交给 Carbon**；最早登场的 Argon 定位已经基本被 Carbon 替代，即将退出 Antigravity 的模型列表。

这套分工和 Google 的[模型选择指南](https://aistudio.google.com/docs/choosing-a-model)一致。真正容易踩坑的是订阅入口：**付费 Google AI Pro 已经能在 Antigravity 桌面应用里用上 Carbon，但在 Gemini 应用（包括移动端和桌面端）里选 Carbon 仍需要 Ultra。** 两边的模型权限和用量都是分开算的。

## 一、四款模型，分别解决什么问题

Argon 和 Carbon 都是先小范围开放给可信安全防御者，两周后才面向开发者和普通用户，因此首次宣布与广泛开放是两个日期。以下日期均为 2026 年：

| 模型 | 首次宣布或受限推出 | 广泛开放 | 主要用途 |
| --- | --- | --- | --- |
| Gemini 4 Argon | 9 月 30 日 | 10 月 13 日 | 深度推理、复杂编程和专业知识工作 |
| Gemini 4 Carbon | 10 月 28 日 | 11 月 10 日 | 困难的长程工程、科学研究与反复验证 |
| Gemini 4 Hydrogen | 11 月 12 日 | 11 月 12 日 | 日常编程、快速执行和多代理中的具体任务 |
| Gemini 4 Neon | 11 月 18 日 | 11 月 18 日 | 复杂交互式工程、文档分析与知识工作 |

### Argon：这一代的起点，如今地位已被 Carbon 替代

Argon 的重点是持续推进多步任务：读懂代码和文档，调查问题，再经过多轮修改与验证交出结果。Google 在[首次公告](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-argon/)中介绍了大规模代码迁移、内存优化等内部应用；[10 月 13 日的开放公告](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-argon/)进一步展示了 Chromium 跨文件重构、ADK Python 性能优化等案例。

给一个陌生仓库改功能，模型需要理解旧接口、查清调用关系、跑测试，发现判断不对还要掉头调整方案。相比单次生成代码片段，Argon 主打的就是这种跨多轮操作的工作连续性。

按[官方模型卡](https://deepmind.google/models/model-cards/gemini-4-argon/)，Argon 是原生多模态稀疏 MoE 模型（由不同专家模块分担计算），支持文本、视觉和音频输入。不过随着更强的 Carbon 和更顺手的 Neon 上线，简单理解，Argon 的位置已经被 Carbon 替代——[Antigravity 已通知](https://antigravity.google/docs/models)将于 **11 月 30 日移除它**，Gemini API 目前仍列有 Argon。新建工作流不用再选 Argon，直接从 Hydrogen、Neon、Carbon 里挑就行。

### Carbon：愿意花更多时间，专门啃少数极难的硬骨头

Carbon 基于 Argon，进一步加强长程编程、科学推理和复杂知识工作。[11 月 10 日的官方介绍](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/)明确提到，它会投入更多 token 深入探索、验证假设，并运行更长的检查循环。

它适合目标明确、但解法路径还不清楚的难题，比如追查跨模块故障、设计复杂迁移方案，或分析一批带图表和工程图的材料。Google 展示的案例包括通过 Antigravity 多代理协作，把历史照片、工程图和规划材料转成可交互的三维场景。

Carbon 的代价是等待时间和额度消耗。让它在后台啃一个卡壳很久的硬骨头很值；但如果改个按钮、调段文案也叫它出手，纯粹是白等加浪费额度。一般场景下把它留给少数极困难的任务就行，不需要事事都开旗舰。

### Hydrogen：简单常规任务首选，免费入口就能用

Hydrogen 主打快速完成具体任务：读代码、搜文件、修常见 bug、跑测试、整理多模态材料。[官方发布页](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/)给出的数据显示，在默认 high 思考档下，相对 Gemini 3.8 Flash，任务完成速度达到 2.5 倍，Terminal-Bench 4.1 成绩从 18.2% 提升到 57%。

它也很适合作为多代理协作中的执行者。Antigravity 的 Orchestrator 会让更强的模型负责规划和复核，再把搜索、编辑、构建与测试交给 Hydrogen。按 Google 在 Terminal-Bench 4.0 的组合评测，这种分工能做到接近 Carbon 单独执行的成功率，同时少消耗 24% 配额、速度快 19%。

官方还展示了一个办公案例：让 Hydrogen 根据 YouTube 视频和设计模板生成 Google Slides 演示稿，再自己检查并修正文字重叠等排版问题。既能看懂素材，又能调工具自查成品，日常杂活交给它已经很够用。

Hydrogen 的覆盖面也最广：Gemini API 有免费层，Antigravity 免费个人版和 Plus 都能用。Gemini 应用免费版聊天默认是 Auto 自动选择，会在 Hydrogen 和更轻量的模型之间切换；付费 Plus 可以手动指定 Hydrogen。

### Neon：速度与深度兼得，最适合当开发主力

Neon 卡在 Hydrogen 与 Carbon 之间，把推理深度、响应速度和消耗平衡得最好。它面向多文件调试、仓库重构、密集文档分析等高频核心工作——任务够复杂，需要靠谱的判断，同时人还在屏幕前等着反馈、随时准备追问和改需求。

按 [Neon 公告](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/)，它支持 PDF、表格、图表、音频和视频等输入，能在长会话里持续调工具、改代码。它和 Hydrogen 都是从 Carbon 适配而来（官方未公开具体参数量和蒸馏细节）。

Neon 的编程成绩也很直观地体现了执行框架的影响：同一个模型在 SWE-sweep 上，用 mini-SWE 框架是 **12.8%**，换用 Antigravity 框架直接拉到 **39.0%**。工具编排、上下文管理和验证回路同样决定产出质量，不能只盯着裸模型看。

目前付费 Pro 和 Ultra 在 Gemini 应用和 Antigravity 桌面应用里都能用 Neon。手头有 Pro 订阅的话，日常开发直接把主力模型定在 Neon 就行，简单常规改动再切到 Hydrogen 省额度。

## 二、Neon 的综合分更高，思考档位仍要选对

截至 11 月 27 日，[Artificial Analysis 的 Google 模型页](https://artificialanalysis.ai/providers/google)采用 Intelligence Index v5.0.2，综合了知识工作、编程、科学推理等评估。以下统一取该页面的对应配置：

| 模型 | 思考档位 | AA Intelligence Index |
| --- | --- | ---: |
| Gemini 4 Neon | xhigh | **62** |
| Gemini 4 Neon | high | **60** |
| Gemini 4 Carbon | high | **60** |
| Gemini 4 Hydrogen | xhigh | **54** |
| Gemini 4 Hydrogen | high | **51** |
| Gemini 4 Argon（AI Studio） | high | **51** |

从榜单看，Neon 的综合分已经明显甩开 Argon，开到 xhigh 档还略高于 Carbon high；就连轻量的 Hydrogen，在 high 档也追平了 Argon。新工作流里，Argon 已经没有明显的优先选用理由。62 对 60 差距很小（指数本身不是正确率），少数极难的长程任务仍值得优先交给 Carbon，日常开发主力选 Neon 更划算。

思考档位直接决定效果、耗时和消耗。API 中，Carbon 默认 medium、最高 high；Neon 和 Hydrogen 默认 high，还多一个更深的 xhigh。常规改动先用中低档就行，碰到推理反复卡住或复杂约束冲突，再往上加档。

不同入口的默认档位也不一样。Antigravity 中，Neon 默认 medium，第四档显示为 Extra（对应 CLI 的 xhigh）；Gemini 应用手选模型提供 Low、Medium、High，默认是 Low。同叫 Neon，不同端默认的思考深度不同，体感速度和质量自然会有差别。

![AA 首发分析中的 Gemini 4 Neon 每任务成本与综合能力对比](assets/aa-neon-launch-cost.png)

图片来源：[Artificial Analysis 的 Neon 首发分析](https://artificialanalysis.ai/articles/gemini-4-neon-intelligence-gain)（11 月 18 日首发配图，保留美元成本坐标及各模型思考档位；正文比较的是 Neon xhigh 与 Carbon high，Carbon 按非优惠标准价计算。图内历史分数与上方 11 月 27 日最新榜单略有差异）。

AA 这份首发分析里，Neon xhigh 的每任务成本比 Carbon high 低约 **17%**，但 Neon xhigh 生成的输出 token 其实还多约 15%，省下来的钱主要靠更低的标准单价。实际算账不能只看每百万 token 标价，最终花多少钱还得结合输出量、调用轮次和返工率一起看。

## 三、API 价格，11 月和 12 月要分开看

以下采用[官方 Standard 定价](https://aistudio.google.com/docs/pricing)，单位为**美元／百万 token**：

| 模型与价格时段 | 未缓存输入 | 缓存读取 | 输出，含思考 |
| --- | ---: | ---: | ---: |
| Argon，至 11 月 30 日 | 2 | 0.10 | 10 |
| Argon，12 月 1 日起 | 4 | 0.20 | 20 |
| Carbon，至 11 月 30 日 | 2 | 0.10 | 10 |
| Carbon，12 月 1 日起 | 4 | 0.20 | 20 |
| Hydrogen | 1.50 | 0.075 | 7.50 |
| Neon | 3 | 0.15 | 15 |

**Argon、Carbon 的首发优惠价将在 12 月 1 日翻倍。** 按相同 token 单价算，Neon 现在比 Carbon 贵 50%，到 12 月 1 日就会反过来比 Carbon 便宜 25%。上面 AA 的每任务成本分析用的是 Carbon 非优惠价，和 11 月底的限时优惠价要分开看。

按一个固定用量算笔账：一段工作流多次调用，累计处理 100 万未缓存输入 + 10 万含思考输出（不含额外收费工具），Hydrogen 要 **2.25 美元**、Neon 要 **4.50 美元**、Carbon 当前 **3 美元**，12 月起涨到 **6 美元**。

四款模型都支持隐式缓存，命中的输入 token 单价直降 95%，长会话和重复读仓库时能不能命中缓存影响很大。搜索等工具会另计费用；缓存折扣也只省输入部分的钱，输出依然按原价算。

### 百万上下文与百万输出，怎样理解

四款 API 都接受文本、图片、音频、视频和 PDF，原生输出为文本。前面提到的图片、视频或三维场景，都是模型调用其他工具协作完成的，不要和基础模型自身的输出能力混在一起。

它们的 **1,048,576 token 窗口由输入、思考和输出共同占用**。默认同步生成上限是 65,536 token（含思考）；需要继续生成时，要调高预算并配合[长输出续接或后台执行](https://aistudio.google.com/docs/long-decode)。输入塞得越满，留给思考和输出的空间就越少。

具体产品里能用多大上下文，还受订阅和客户端限制：Gemini 应用免费版是 32K、Plus 是 128K，Pro 和 Ultra 是 1M；Antigravity 当前的 Neon 文档列出最高 512K。并不是每个入口都能直接用满 1M。

## 四、订阅怎么选：先区分 Gemini 应用与 Antigravity 桌面应用

Google 的消费级 AI 订阅同时覆盖 **Gemini 应用（包括移动端和桌面端）**和面向开发的 **Antigravity 桌面应用**，两边的模型权限和额度分开算。按[美国区订阅页](https://gemini.google/us/subscriptions/?hl=en)、[Gemini 应用模型帮助](https://support.google.com/googleone/answer/18648722?hl=en)及 [Antigravity 当前权限表](https://antigravity.google/docs/models)，个人基础方案公开常价如下：

| 套餐 | 月费（美元） | Gemini 应用模型 | Antigravity 桌面应用的 Gemini 模型 | 云存储 |
| --- | ---: | --- | --- | ---: |
| Free | 0 | Auto 自动选择 | Hydrogen | 15GB |
| AI Plus | 4.99 | Hydrogen | Hydrogen 基础档 | 400GB |
| AI Pro | 19.99 | Hydrogen、Neon | 付费版含 Hydrogen、Neon、Carbon；Argon 将于 11 月 30 日移除 | 5TB |
| AI Ultra 5x | 99.99 | Hydrogen、Neon、Carbon | 同上，更高用量 | 20TB |
| AI Ultra 20x | 199.99 | Hydrogen、Neon、Carbon | 同上，更高用量 | 30TB |

Pro 另有[公开年付方案](https://one.google.com/about/google-ai-plans/?gl=US&hl=en)，**199.99 美元／年**，摊下来约 **16.67 美元／月**（一次付清全年，按月付仍是 19.99 美元）。表里列的是基础存储规格，另可选更高存储版本。

**如果是冲着在 Antigravity 里用 Carbon 去的，付费 Pro 就够了，没必要直接上 Ultra。** Ultra 真正多出来的价值，是更高的用量上限，以及在 Gemini 应用里也能直接选 Carbon。要不要多花钱升级，看你平时容不容易顶到 Pro 的额度上限就行。

### 额度按计算消耗计，不再是一张固定日次数表

[Gemini 应用当前规则](https://support.google.com/gemini/answer/16275805?hl=en)把模型、提示复杂度、功能和对话长度都折算进算力消耗，额度每 5 小时刷新，同时受周上限约束。短问答扣得少，长对话、文件分析、Deep Research 和视频任务扣得快。

Gemini 应用里，Plus 用量是免费版的 **2 倍**，Pro 是 **4 倍**；Ultra 5x、20x 则是以 **Pro 为基准**（注意分母不同，按算力计量也不对应固定的每日条数）。

[Antigravity 的规则](https://antigravity.google/docs/plans?hl=en)另算：Free 和 Plus 的基础额度每周刷新；付费 Pro、Ultra 是 5 小时窗口加周上限。里面的 Gemini 模型走[共享额度池](https://antigravity.google/blog/changes-to-antigravity-plans/)，其他厂商模型另池计算。在几个 Gemini 模型之间切换只会改变消耗速度，不会多出一份独立额度。

Google 也明确，[各产品有各自的 AI 使用限制](https://support.google.com/googleone/answer/16286513?hl=en)，Gemini 应用、Antigravity 和 Flow 的额度各算各的。Pro、Ultra 基础额度用完后，可以另购 AI credits 续用支持的产品，按量额外扣费。

### 普通试用与家庭共享，限制也不同

普通免费或促销的 Pro 试用，额度和模型范围往往比正式付费版缩水（部分符合资格的高级设备捆绑试用除外），不能把正式 Pro 的 Carbon、Neon 权限直接套到试用账号上，具体差异见 [Antigravity 套餐说明](https://antigravity.google/docs/plans?hl=en)。

家庭组最多可与另外 5 人共享部分权益，但[官方家庭帮助](https://support.google.com/googleone/answer/9004015?hl=en)明确写着，存储由家庭共用，**Flow 和 Antigravity 的使用额度同样由家庭共用**。买一份订阅拉五位家人进来，不会变出六份独立编程额度。此外，Pro 附带的 YouTube Premium Lite 仅限管理者本人，Ultra 的 YouTube Premium Family 还有同住要求。

组建家庭组要求管理者成年、成员在同一国家。共享存储不会让家人看见彼此的文件，AI 功能和用量则按各产品自己的共享规则执行。

其他附加福利按自己用不用得上来看就行：Pro 带 5TB 存储、Gemini Notebook 和更深的 Google 应用集成；Flow 的创作点数只能用在 Flow 里，不能当 Antigravity token；YouTube、Google Home 等权益受地区限制，没必要把用不上的福利硬折算成“回本”。

### 黑五优惠与地区资格，按当前账号判断

Google 订阅负责人 [Vikas Kansal 此前公布](https://x.com/vikaskansalHQ/status/2123833450297995624)，现有 AI 或存储订阅用户可提前参加 Plus 与年付 Pro **最高优惠 50%**的活动，具体折扣视当前套餐而定。早鸟窗口写到 11 月 26 日，现在（11 月 27 日）能不能拿到优惠以及续费条件如何，直接看自己账号的结账页最准。

地区也要按产品分开看。[Google AI 计划的支持列表](https://support.google.com/gemini/answer/16275805?hl=en)包含香港、澳门，但 [Antigravity 当前列表](https://antigravity.google/docs/faq)没有中国大陆、香港、澳门。Antigravity 要求年满 18 岁，Gemini 应用和其他功能的年龄门槛则因地区而异。能买到 Google AI 订阅，不代表里面的 Antigravity 在同一地区就能直接用。

需要进一步看编程入口、套餐和使用限制，可查看 [Google AI / Gemini / Antigravity 介绍](https://codingplan.fyi/platforms/google-ai/)。

## 五、自己写应用，API 仍要单独考虑

AI Studio 网页体验、Google AI 订阅基础额度、额外 AI credits 和开发者 Cloud 赠金，是彼此独立的几套权益。自己写应用走 API key 发请求，看的是项目的免费层或按量计费规则；买了 Pro 或 Ultra，不代表外部应用调 API 就能免单。

官方[模型选择指南](https://aistudio.google.com/docs/choosing-a-model)写得很清楚：Hydrogen 有免费 API 层，Neon、Carbon 需要付费 API 层；AI Studio 网页则另有对应的订阅体验权限。如果习惯用聚合平台，[OpenRouter](https://api.dreamfree.space/c/s/cpyqopenrouter/20261127_gemini_models_subscriptions) 上也已经接入了 [Gemini 4 Neon](https://openrouter.ai/google/gemini-4-neon)，按该平台规则独立计费。

旧教程里常见的个人版 Gemini CLI 登录和每日次数也过时了。[Google 停用说明](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals?hl=en)明确，个人、Pro、Ultra 的旧 Code Assist／Gemini CLI Google 登录接入已于 6 月 18 日停止，建议迁移到 Antigravity。要在第三方编程客户端里接 Gemini，按[官方接入说明](https://antigravity.google/docs/faq)走独立 API key 就行。

## 六、怎么选：Hydrogen 跑日常，Neon 当主力，Carbon 啃难题

整体看下来，一般场景按三档分工最省心：**简单常规任务用 Hydrogen，开发主力直接选 Neon，只有少数极困难的长程任务才交给 Carbon**。Argon 的定位已经被 Carbon 接替，即将退出 Antigravity，新工作流不用再考虑它。

- **简单常规任务、日常问答、快速原型**：直接用 Hydrogen（免费入口就能跑）；需要更高的 Gemini 应用额度和云存储，再上 Plus（4.99 美元／月）。
- **日常主力开发、多文件调试与重构**：主力模型定在 Neon，开付费 Pro（19.99 美元／月）就能在 Gemini 应用和 Antigravity 桌面应用里同时用上，Antigravity 里的 Carbon 权限也已经含在里面。
- **少数极困难的长程工程、深度研究**：把难题交给 Carbon；只有经常撞到 Pro 用量上限，或者必须在 Gemini 应用里用 Carbon 时，再考虑升级 Ultra 5x 或 20x。
- **开发自己的应用、接第三方客户端**：单独算 API 成本、缓存命中和工具费用，别拿消费订阅的模型名单去套 API 权益。

近期有两个时间点要留意：**11 月 30 日 Antigravity 正式移除 Argon**（定位由 Carbon 接替，API 侧目前仍保留）；**12 月 1 日 Argon 和 Carbon 的 API 优惠价结束、单价翻倍**，之后 Neon 的按量单价会比 Carbon 便宜 25%。
