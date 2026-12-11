# MiniMax M4 拿到 AA 47 分：追平 Kimi 之后，真实编程到底怎么样？

**更新日期：2026.12.5**

MiniMax M4 上线后，前端交互和 3D 视觉演示是首批实测的亮点。现在 Artificial Analysis、LiveBench 2.0、threejseval 和 Bug Hunt Bench 四组独立公开评测陆续放榜，足以回答开发者更关心的问题：把炫技演示放一边，M4 到底能不能接手日常工程开发？

M4 已经跨进 Artificial Analysis 已评测中国实验室模型的第一梯队，总分追平 Kimi K3.1 Pro，而且在 AA 体系下的单任务成本压低了一半以上。仓库编码的代际进步、3D 视觉生成的表现，都有了新增评测证据，但一进入长程自主交付、浏览器操作和真实代码库修 bug，短板依然明显，还不能无条件当成全能工程主力。

## AA 47 分，追平的具体是什么

在 [Artificial Analysis 模型榜](https://artificialanalysis.ai/leaderboards/models)（[Intelligence Index v5.0.2](https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index)）中，MiniMax M4 的 max 档位拿到 **47 分**，与 Kimi K3.1 Pro max 并列 AA 已评测中国实验室模型的最高分。这项指数汇总了 9 套子评测，用来衡量综合能力位置，本身不是任务通过率。

代际涨幅要先分清参照系，否则容易高估。根据 [Artificial Analysis 官方测评帖](https://x.com/ArtificialAnlys/status/2128949346867843393)，M4 这波 **+28 分** 的跃升，对比的是前代 **MiniMax M3**（19 分升至 47 分）；如果拿很多开发者日常在用的 **MiniMax M3.1 Flash**（当前榜单 29 分，单任务平均成本约 3.43 元）当基线，M4 实际高出的是 **+18 分**。两档跨度不一样，不能混着算。

把视野放回全榜坐标系，M4 的位置同样清楚：它高于 GLM-5.4 max 的 42 分，但距离榜首梯队的 GPT-6.2 Sol max（57 分）、Claude Opus 5.5 max（59 分）和 Gemini 4 Neon xhigh（62 分）还有 10 到 15 分的差距。所谓“追平”，追平的是 AA 已测国产模型的最高总分，不是和全球头部模型拉齐。

费用对比也是同理。截至 12 月 5 日，[MiniMax M4 模型页](https://artificialanalysis.ai/models/minimax-m4) 显示其 AA 单任务平均成本为 **\$1.74**（以下海外美元参考费用均按 1 美元约 7 元估算，约 12.18 元），比同为 47 分的 Kimi K3.1 Pro（\$3.68，约 25.76 元）低了约 52.7%，也远低于 [GLM-5.4](https://artificialanalysis.ai/models/glm-5-4) 的 \$5.08（约 35.56 元）。但放到全榜里，GPT-6.2 Sol 拿了 57 分，单任务平均成本却只有 \$1.01（约 7.07 元），所以 M4 在 AA 上性价比很突出，但称不上全榜最便宜。

![MiniMax M4 在 Artificial Analysis Intelligence Index v5.0.2 中的得分与成本位置](assets/aa-intelligence-cost.jpg)

*图片来源：[Artificial Analysis](https://x.com/ArtificialAnlys/status/2128949346867843393)（Intelligence Index v5.0.2，展示 M3 至 M4 跃升及 M4 与 Kimi K3.1 Pro 同分下的单任务成本位置；具体观测值以当日模型页为准）*

| 模型 | AA 指数（v5.0.2） | 单任务平均成本（美元 / 约合人民币） |
| --- | --- | --- |
| MiniMax M4（max） | 47 | \$1.74（约 12.18 元） |
| Kimi K3.1 Pro（max） | 47 | \$3.68（约 25.76 元） |
| GLM-5.4（max） | 42 | \$5.08（约 35.56 元） |
| GPT-6.2 Sol（max） | 57 | \$1.01（约 7.07 元） |

*注：数据取自 [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models)（2026-12-05 读取），美元按 1 美元约 7 元估算；单任务成本为指数任务加权平均。*

顺带提一句速度：当日 M4 模型页的估算任务推理时间是 16.6 分钟（GLM-5.4 为 14.1 分钟）。AA 的任务时间是拿输出 token 除以端到端输出速度推算出来的，服务端采样随时会飘，不能直接等同于你在本地跑完一个工程需求的实际耗时。

## 编程进步坐实了，终端和浏览器仍落后

同为 AA 47 分，拆开子项就能看出 MiniMax M4 和 Kimi K3.1 Pro 根本不是同一条能力曲线。

在偏重代码仓库任务的 **FrontierCode-AA 2.0** 上，[AA 测评帖](https://x.com/ArtificialAnlys/status/2128949346867843393) 给出 M4 拿到了 **33%**，超过 GLM-5.4（28%）、Qwen4 Max（26%）和 Kimi K3.1 Pro（25%）。但在偏重命令行实操的 **Terminal-Bench 4.1** 上，M4 虽然从 M3 的 2% 暴涨到了 **56%**（高过 [GLM-5.4 的 46%](https://x.com/ArtificialAnlys/status/2128925339179221033)），依然落后 Kimi K3.1 Pro 的 **68%** 整整 12 个百分点；科学计算终端题 **Terminal-Bench-Science 0.1** 则从不足 1% 升到了 **43%**。单看仓库写代码，M4 占了上风；在这组终端任务中，Kimi 得分更高。

由 Abacus.AI 赞助并用于自身产品的 [LiveBench 2.0](https://livebench.ai/?previewmode=true)（[方法说明](https://livebench.ai/#/methodology)，release 2026-11-06，单次运行，原则上采用模型最高支持 effort，7 套题按当前权重汇总）也给出了高度一致的切面。

| 模型 | 加权总分 | Coding | 长程 Agent | 浏览器操作 |
| --- | --- | --- | --- | --- |
| MiniMax M4 | 73.0 | 79.3 | 50.9 | 68.5 |
| Kimi K3.1 Pro | 68.7 | 67.8 | 38.7 | 75.9 |
| Qwen4-Max | 73.1 | 69.8 | 46.6 | 80.7 |
| GPT-6.2 Sol | 80.3 | 83.7 | 63.6 | 88.2 |

*注：数据取自 [LiveBench 2.0](https://livebench.ai/?previewmode=true)（2026-12-05 读取，release 2026-11-06，单次运行）；Coding 含 24 项任务、长程 Agent 18 项、浏览器操作 25 项。*

M4 在 LiveBench Coding 上拿到 **79.3**，领先 Qwen4-Max（69.8）和 Kimi K3.1 Pro（67.8）约 10 分，离 GPT-6.2 Sol（83.7）也不算太远，和 AA 的 FrontierCode-AA 2.0 互相印证——写代码这件事，M4 的进步是实打实的。

可一旦离开纯编码，M4 的短板就露出来了。它和 Qwen4-Max 的总分几乎打平（73.0 对 73.1，这么小的差值分不出高下），但结构截然不同：M4 的长程 Agent（50.9）比 Qwen4-Max（46.6）和 Kimi（38.7）高一截，离 Sol 的 63.6 却还差十多分；浏览器操作（68.5）更是明显偏弱，不仅追不上 Sol（88.2）和 Qwen4-Max（80.7），还输给了总分更低的 Kimi（75.9）。

此外，M4 在 LiveBench 的 Design 项拿了 77.3。这一项测的是 Word、PDF 和幻灯片的文档排版设计，跟网页界面审美没关系，不能拿它给前端能力背书。几套题各测各的，写代码分高不代表终端和浏览器操作也顺手，没法揉成一个万能排名。

## Three.js 真人盲测第 4，视觉优势有了量化证据

首批 3D 演示之外，社区盲测榜 [threejseval](https://threejseval.com/ranking)（[方法 v0.3](https://threejseval.com/methodology)）补上了多场盲投证据：系统把同提示词生成的两个 Three.js 场景匿名摆在一起，由真人投票盲选，再用 Bradley–Terry 模型拟合 Elo 分。榜单目前累计 42,049 票、51 款模型上榜，总 Elo 按满足门槛的场景等权平均计算。

MiniMax M4 排在总榜 **第 4 名**，拿到 **1995 ± 88**，累计打满 **669 场** 对决，覆盖全部 **16/16** 个场景。相比之下，同样未标注 effort 的国产模型 GLM-5.4 排在第 28 名（1452 ± 114，263 场，仅覆盖 13/16 场景，单场参考费用 \$0.36，约 2.52 元）。

![threejseval 社区盲测 Elo 得分与单场成本分布](assets/threejseval-ranking.png)

*图片来源：[threejseval](https://threejseval.com/ranking)（CC BY 4.0，原图取自 [threejseval 数据说明](https://threejseval.com/agents)；横轴为单场参考费用且左贵右便宜，纵轴为真人盲投拟合 Elo 偏好分，图中未标全所有机型，具体样本量与 95% 置信区间见下表）*

| 模型（含榜单档位标注） | 总榜名次 | Elo（95% 区间） | 样本与场景覆盖 | 单场参考费用（美元 / 约合人民币） |
| --- | --- | --- | --- | --- |
| GPT-6.2 Sol（High） | 第 2 | 2118 ± 85 | 909 场（16/16） | \$0.37（约 2.59 元） |
| Claude Opus 5.5（High） | 第 3 | 2018 ± 82 | 1736 场（16/16） | \$2.67（约 18.69 元） |
| MiniMax M4（未标 effort） | 第 4 | 1995 ± 88 | 669 场（16/16） | \$1.46（约 10.22 元） |
| Gemini 4 Neon（High） | 第 5 | 1987 ± 86 | 700 场（16/16） | \$1.37（约 9.59 元） |

*注：数据取自 [threejseval](https://threejseval.com/ranking)（2026-12-05 读取）；排第 1 的 Fable 5.2 High 仅覆盖 1/16 场景且区间宽达 ±331，未列入主力对比。费用为记录用量乘以 API 标价或供应商记录成本，非订阅实付，按 1 美元约 7 元估算。*

这张表要连着置信区间和费用一起看。M4 在这套 3D 视觉偏好榜上靠前，但绝不能拿 8 分的微弱差距去喊“M4 击败了 Gemini 4 Neon”：M4（1995 ± 88）比 Neon High（1987 ± 86）高 8 分、比 Opus 5.5 High（2018 ± 82）低 23 分，三家的 95% 置信区间大片重叠，这些区间不足以支持谁明确胜出的结论。反倒是排第 2 的 GPT-6.2 Sol High 拉开了更明显的身位，Elo 高出 M4 一百多分，单场参考费用却只有 \$0.37（约 2.59 元），不到 M4（\$1.46，约 10.22 元）的三分之一。

另外也要认清这个榜单测的是什么。threejseval 的题目绝大多数是静态或轻动画构图，只有少量真实交互和物理模拟任务。即便 M4 在部分构图场景里拿到高票，代表的也是真人对画面观感的偏好，不等于物理逻辑严密，更不代表它生成的 3D 代码拿去就能直接上生产。

## 真实代码库修错，没有跟着同步起飞

如果说 AA、LiveBench 和 threejseval 让人对 M4 产生了“工程主力候选”的期待，Pawel Huryn 维护的 [Bug Hunt Bench](https://bughunt.productcompass.pm/)（更新于 2026-12-04，[方法说明](https://bughunt.productcompass.pm/method)）补上了真实修错这一面。

这套基准不考从零写玩具，而是把模型丢进两套真实生产代码库：一个约 2.8 万行的 TypeScript VS Code 扩展（预埋 45 个 bug），外加一个约 6 万行的 React/Supabase LMS 系统（预埋 60 个 bug），总共 **105 个预埋 bug**。这些 bug 大多从真实修复历史里还原出来，而且**仓库原有的测试套件依然全部通过**——也就是说，模型改完代码看到测试全绿，完全不代表 bug 修掉了。每个仓库给同一段提示词跑一轮，最后由盲审裁判对照标准答案看 diff 打分；改一半或者只在总结里宣称修好的，一律不给分。

| 模型（档位） | 执行框架与接入 | 采样次数 | 平均修复预埋数（占 105 题约比） | 平均耗时 |
| --- | --- | --- | --- | --- |
| MiniMax M4（max） | Claude Code / MiniMax API | 3 次均值 | 31.3 / 105（约 29.8%） | 60.2 分钟 |
| Kimi K3.1 Pro（max） | Claude Code / Moonshot | 3 次均值 | 36 / 105（约 34.3%） | 64.8 分钟 |
| GPT-6.2 Sol（max） | Codex CLI | 3 次均值 | 54.7 / 105（约 52.1%） | 68.2 分钟 |

*注：数据取自 [Bug Hunt Bench](https://bughunt.productcompass.pm/)（2026-12-05 读取，原榜更新于 2026-12-04）；榜单中 Kimi 为实付账单而 M4 与 Sol 为标价估算，口径不统一，故表内不并列费用。耗时为共用机器排除依赖安装与健康检查后的运行时间，细小差异不作速度胜负判定。*

数字非常直白：同样挂在 Claude Code 下跑 3 轮，M4 平均只修掉 **31.3 个**预埋 bug（约 29.8%，注意 31.3 是修复个数，不是 31.3% 的成功率），落后于同框架的 Kimi K3.1 Pro（36 个）和 Claude Opus 5.5 max（41.7 个，66.9 分钟），和 Codex CLI 下的 GPT-6.2 Sol（54.7 个）差距更大。M4 顺手修掉的 6.3 个未预埋问题，按规则不计入 105 题总分。在 All runs 列表里，GLM-5.4 max 只跑了单次，修出 28 / 105（另修 3 个，70.4 分钟），和 M4 三次均值拉不开稳定差距，单次样本也不足以判稳胜。

这种任务差异，和发布首日就已经出现过的私有题库 [ModelDial](https://modeldial.com/models/MiniMax-M78?axis=overall&config=MiniMax-M78~max)（[方法](https://modeldial.com/method)）方向相近。截至 12 月 5 日复查，M4 在 ModelDial 上的分数没有变化：总分 56.2，其中前端工程为 **80.3**，后端工程为 **47.8**，自主交付是 **58.6**（审美 33、可维护性 57）。一边是前端高分和 3D 盲测第 4，一边是后端与真实修错偏弱，M4 的偏科特征已经相当清楚。

## 便宜和可靠，各自都有前提条件

很多人看到 AA 费用表，第一反应是“M4 又强又省”。省钱没错，但得看是在什么计费结构和什么任务形态下省。

按 [AA 原帖](https://x.com/ArtificialAnlys/status/2128949346867843393)记录，M4 每项指数任务平均输出 **149k** token，比 Kimi K3.1 Pro 的 **72k** 多出一倍有余，总费用却便宜了约 52.7%（\$1.74 对 \$3.68）。帮大忙的是缓存定价：AA 页面记录的 M4 国际标价是输入 \$0.80、缓存读取 \$0.05、输出 \$3.10 每百万 token，缓存读取单价只有 Kimi（\$0.20）的四分之一。这一优势仍取决于具体工作流的缓存命中和累计用量。[LiveBench 2.0](https://livebench.ai/#/methodology) 换算出的成功任务参考费用（把平均任务成本除以得分乘以 100，把失败损耗分摊进去），M4 是 \$0.539（约 3.77 元），比 Kimi 的 \$1.074（约 7.52 元）和 GLM-5.4 的 \$1.769（约 12.38 元）划算不少，紧贴 GPT-6.2 Sol 的 \$0.523（约 3.66 元）。

可换到 threejseval，画面就变了：M4 单场参考费用是 \$1.46（约 10.22 元），比 Gemini 4 Neon High（\$1.37，约 9.59 元）还贵一点，更接近 GPT-6.2 Sol High（\$0.37，约 2.59 元）的四倍。AA 单任务、LiveBench 归一化成功费用、threejseval 单场费用和 Bug Hunt 整套代码库估算（M4 整套约 \$8.19，合人民币约 57.33 元）各自的题长、失败分摊和缓存占比完全不同，没有统一分母，根本无法换算成一个放之四海而皆准的“省钱总榜”。

国内开发者直接看人民币标价会更直观。根据 [MiniMax 官方定价文档](https://platform.minimax.cn/docs/pricing/overview)，M4 国内按量 API 为输入 **5 元**、输出 **20 元**、缓存读取 **0.30 元** / 百万 token，明显低于 [智谱 GLM-5.4](https://bigmodel.cn/pricing) 的 8 / 28 / 2 元每百万 token，但单价是自家 M3.1 Flash（1 / 4 / 0.10 元）的 3 到 5 倍。需要区分的是，普通 API Key 按量扣余额，和 M Plan 这类套餐额度是两套计费方式，原始每百万 token 标价也不能直接当成跑完一个复杂任务的实际花费。想核对不同套餐与接入方式的细则，可以顺手看下 [MiniMax 平台介绍](https://codingplan.fyi/platforms/minimax/)，或直接从 [MiniMax 订阅与体验入口](https://api.dreamfree.space/c/s/cpyqminimax/20261205_minimax_m4_review) 试跑手头任务。

可靠度同样要拆开看，不能只盯一个“幻觉率腰斩”。在 3000 题的 [AA-Omniscience v1.1](https://artificialanalysis.ai/evaluations/omniscience) 知识与幻觉测试里，[AA 公布的数据](https://x.com/ArtificialAnlys/status/2128949346867843393) 显示 M4 相比前代 M3 的变化很有意思：净分从 **-6** 拉到 **16**，幻觉率从 **91%** 降到 **42%**，答题率从 **98%** 降到 **67%**，而知识准确率反而从 **45%** 微降到 **41%**。

这里要看清指标定义：AA-Omniscience 的幻觉率是「错误数 ÷（错误 + 部分回答 + 未尝试）」，衡量的是在**没答对的题目里**错误回答的占比，并不是“所有回答里有 42% 是假的”。哪怕如此，这四个数字合在一起传达的信号很清楚：M4 变稳，靠的是学会了拿不准就闭嘴、少硬猜，而不是脑子里的准确知识变多了。这支持它在该知识题集上更少乱猜；涉及冷门事实和 API 细节时，仍需查文档核对。

## 现阶段适合先交哪些任务

把这几组新旧实测拼在一起，MiniMax M4 眼下最合适的位置并不模糊。

**优先交给 M4 试手的，是前端界面、交互原型和 Three.js 3D 可视化。** ModelDial 前端工程 80.3 的底子，叠上这次 threejseval 真人盲测第 4 且 16 个场景全覆盖的成绩，使它成为这类任务里值得优先试用的候选。

**可以放进备选、带验收试用的，是需求边界清晰、容易验收的仓库编码。** AA FrontierCode-AA 2.0 拿到 33%、LiveBench Coding 79.3，加上国内 0.30 元每百万 token 的超低缓存读取价，支持在大仓库常规功能开发中试用它——前提是你自己把需求拆清楚，并且有明确的测试或代码审查兜底。

**暂时不要直接交权做主力的，是生产环境深水区排错、重度终端运维、浏览器自动化和无人值守的长程交付。** Bug Hunt Bench 平均 31.3 / 105 的修复数、AA Terminal-Bench 4.1 落后 Kimi 12 个百分点、LiveBench 长程 Agent 50.9 和浏览器操作 68.5，都在提醒同一件事：一旦任务链条变长，或者线上 bug 躲在原有绿灯测试背后，M4 的稳定性还撑不起放手不管。可以同时试用该任务上表现更好的模型，并保留人工复核与新增回归测试。

另外两点实用提醒：第一，手里已经在用 **MiniMax M3.1 Flash** 跑高频轻量任务的话，没必要一刀切全迁到 M4，单价差着好几倍，把 M4 留给真正需要更强前端和代码能力的环节更划算；第二，别把 M4 当成已经开源可本地部署的模型。截至 12 月 5 日，[MiniMax-M4 官方 GitHub 仓库](https://github.com/MiniMax-AI/MiniMax-M4) 首页依然只挂着即将发布的预告，AA 方面也确认权重需等内部与第三方安全评估完成后才会放出，许可证同样还没宣布。

眼下想用 M4，走官方 API、M Plan 或 MiniMax Code 是最直接的路径。把它放进前端交互和有明确验收的常规编码里，已有评测给出了值得试用的理由；至于更重的复杂修错和自主交付，先拿自己仓库里的真实需求跑两轮验收，比看任何一张单榜都靠谱。
