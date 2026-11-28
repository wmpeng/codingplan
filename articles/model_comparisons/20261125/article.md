# 2026年11月主流大模型能力对比：Fable 5.2、Gemini 4 Neon、GPT-6.2、Qwen4 与 GLM-5.4 怎么选

**更新日期 2026.11.25（11/26 补全浏览器榜单与官网价目）。** 数据来源：[Coding Plan](https://vibecoding.dreamfree.space/)，主评测取自 [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models)（v5.0.2）、[LiveBench 2.0](https://livebench.ai/)（11/06）、[Arena WebDev](https://arena.ai/leaderboard/code/webdev)（11/23）及 [AA-Omniscience v1.1](https://artificialanalysis.ai/evaluations/omniscience)；另附 [KingBench 4 个人实测](https://x.com/aicodeking/status/2124731584490111224)（11/23）。本文仅据公开数据与官方文档整理，无主观打分。

**本期变化（2026-11-25，相较 2026-10-24）：**

- **海外三强换代，榜首分裂**：**Claude Fable 5.2**（11/09）拿下 AA 综合与知识净分第一；**Gemini 4 Neon** 居 LiveBench 第一；**GPT-6.2 Astra**（11/17）居 LB Coding 第一，**Sol** 与 **GPT-6.1 Terra**（10/26）拉低日常开发成本。
- **国产分化三条线**：**Qwen4-Max**（11/16）居国产 LB 总分、长程与 WebDev 前十；**Kimi K3.1 Pro** 居国产 AA 与知识净分第一；**DeepSeek 1017** 稳居国产修代码与低价首位。
- **GLM-5.4 开放套餐与多模态**：11/23 发布并向 Coding Plan 全量开放，按量 API 与权重待安全评估；三项公开榜未收录，[KingBench 4](https://x.com/aicodeking/status/2124731584490111224) 排 **第 7/19（33.2/60）**，单列参考。
- **国产权重落地**：Kimi K3.1 Pro、MiniMax-M3.1-Flash 与正式版 **Tencent Hy4**（新增视觉）均已放出权重（非 MIT/Apache）；Qwen4-Max 仅云端 API。
- **低价卷入 0.1–0.5 美元，知识幻觉成硬分水岭**：Meta 新推 **Muse Ember**（11/09）拉低高频门槛，但多款低价代码模型无搜索知识净分趋零或为负。
- **榜单改版与涨价节点**：AA 升 v5.0.2、LB 升 11/06 加权版，不可跨期相减；Gemini 4 Carbon / Argon 优惠 **11/30 到期**，12/1 起翻倍。

## 11 月格局重构：没有通吃的冠军，先按任务分流

11 月迎来下半年最密集换代，但各家优化重心彻底分化：**Fable 5.2** 擅长复杂知识与超长程 Agent，最高档任务费却是 Astra 的 6.6 倍且单步代码偏弱；**Gemini 4 Neon** 最全能但非前端榜首；**DeepSeek 1017** 修代码逼近海外主力，无搜索问答却容易胡编。再按“总榜第一一把切”必然多花钱或用错场景，下文按总表、综合/代际、编程、知识、厂商与成本拆解，文末给直接落地的组合。

## 一、格局总览：28 款主流模型四维速查表

27 款按 **AA v5.0.2** 显示整数分降序排列（同分不判强弱），AA 未收录的 **GLM-5.4** 置末尾；4 款旧代见第二章代际表。“—”表示未收录，输入模态仅列已核实项。

| 模型 | 上下文（输出上限） | 已核实输入 | AA v5.0.2 | LB 总分/Coding/长程 | WebDev（名次） | 知识净分 |
|---|---|---|---:|---|---|---:|
| **Claude Fable 5.2** | [1M](https://platform.claude.com/docs/en/models/fable-5-2/overview)（128K） | 文本、图像 | 65 | 84.9 / 79.2 / 82.9 | 1822（#1） | 66.8 |
| **GPT-6.2 Astra** | [1,050,000](https://developers.openai.com/api/docs/models/gpt-6.2-astra)（128K） | 文本、图像 | 62 | 84.9 / 91.9 / 70.8 | 1761（#7） | 50.0 |
| **Gemini 4 Neon** | [1,048,576 共享](https://aistudio.google.com/docs/models/gemini-4-neon)（默认 65K） | 文本、图像、音频、视频、PDF | 62 | 87.4 / 89.7 / 82.6 | 1765（#5） | 54.8 |
| **Gemini 4 Carbon** | [1,048,576 共享](https://aistudio.google.com/docs/models/gemini-4-carbon)（默认 65K） | 文本、图像、音频、视频、PDF | 60 | 83.3 / 91.0 / 71.8 | 1769（#4） | 53.5 |
| **Claude Opus 5.5** | [1M](https://platform.claude.com/docs/en/models/fable-5-2/overview)（128K） | 文本、图像 | 59 | 83.4 / 87.1 / 72.8 | 1820（#2） | 48.1 |
| **GPT-6.2 Sol** | [1,050,000](https://developers.openai.com/api/docs/models/gpt-6.2-sol)（128K） | 文本、图像 | 57 | 80.3 / 83.7 / 63.6 | 1755（#8） | 40.4 |
| **Claude Sonnet 5.5** | [1M](https://platform.claude.com/docs/en/models/fable-5-2/overview)（128K） | 文本、图像 | 55 | 76.8 / 77.2 / 62.5 | 1773（#3） | 30.5 |
| **Gemini 4 Hydrogen** | [1,048,576 共享](https://aistudio.google.com/docs/models/gemini-4-hydrogen)（默认 65K） | 文本、图像、音频、视频、PDF | 54 | 77.0 / 78.5 / 61.8 | 1701（#14） | 46.3 |
| **GPT-6.1 Terra** | [1,050,000](https://developers.openai.com/api/docs/models/gpt-6.1-terra)（128K） | 文本、图像 | 51 | 78.6 / 89.2 / 55.3 | 1686（#16） | 29.6 |
| **Gemini 4 Argon** | [1,048,576 共享](https://aistudio.google.com/docs/models)（默认 65K） | 文本、图像、音频、视频、PDF | 51 | 77.7 / 85.7 / 58.5 | 1682（#18） | — |
| **Muse Wonder Full** | [1M（AA）](https://artificialanalysis.ai/leaderboards/models) | 见官方说明 | 50 | — | 1724（#12） | 30.6 |
| **Kimi K3.1 Pro** | [1,048,576](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) | 文本、图像 | 47 | 68.7 / 67.8 / 38.7 | 1683（#17） | 29.9 |
| **Muse Wonder** | [1M（AA）](https://artificialanalysis.ai/models/muse-wonder) | 文本、图像、语音、视频（AA） | 44 | 70.7 / 74.9 / 46.2 | 1646（#27） | 25.1 |
| **Qwen4-Max** | [1,000,000](https://www.alibabacloud.com/help/en/model-studio/qwen4-max)（思考 262K） | 文本、图像、视频 | 43 | 73.1 / 69.8 / 46.6 | 1752（#9） | 27.7 |
| **Claude Haiku 5.5** | [1M](https://platform.claude.com/docs/en/models/haiku-5-5/overview)（128K） | 文本、图像 | 37 | 68.9 / 77.6 / 47.9 | 1595（#44） | 12.3 |
| **Muse Ember** | [1M](https://dev.meta.ai/)（512K） | 文本、图像、音频、视频（官方） | 36 | — | 1607（#42） | 7.4 |
| **Grok 4.7** | [500,000](https://docs.x.ai/developers/models/grok-4.7) | 文本、图像 | 35 | 67.9 / 73.1 / 45.3 | 1639（#29） | 31.2 |
| **Tencent Hy4** | [1,048,576](https://github.com/Tencent-Hunyuan/Hy4) | 文本、图像、视频 | 35 | — | 1650（#26） | 5.4 |
| **DeepSeek V4.1 Flash 1017** | [1M](https://api-docs.deepseek.com/quick_start/pricing/)（384K） | 文本、图像 | 32 | 70.3 / 80.4 / 38.8 | 1659（#22） | 0.9 |
| **GLM-5.3** | [1M](https://artificialanalysis.ai/leaderboards/models) | 文本 | 32 | — | 1623（#34） | 6.0 |
| **MiMo-V2.6-Pro** | [1M（模型卡）](https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Pro-RL) | 文本、图像、音频、视频（模型卡） | 30 | 66.1 / 64.5 / 36.4 | 1622（#35） | -4.5 |
| **MiniMax-M3.1-Flash** | [最高 1M](https://huggingface.co/MiniMaxAI/MiniMax-M3.1-Flash) | 文本、图像、视频 | 29 | 63.7 / 68.8 / 25.7 | 1582（#49） | — |
| **Step 5 Preview** | [1M](https://platform.stepfun.com/docs/zh/guides/models/step-5-preview)（托管输出 64K） | 文本、图像、视频 | 29 | 54.9 / 67.6 / 19.4 | 1570（#53） | — |
| **GPT-6 Luna** | [1,050,000](https://developers.openai.com/api/docs/models)（128K） | 文本、图像 | 28 | 60.4 / 70.8 / 24.7 | 1579（#51） | -8.3 |
| **GLM-5.3-Flash** | [1M](https://artificialanalysis.ai/models/glm-5-3-flash) | 文本、图像 | 28 | 60.7 / 70.9 / 20.7 | 1611（#40） | — |
| **MiMo-V2.6-Flash** | [1M（模型卡）](https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Flash-RL) | 文本、图像、音频、视频（模型卡） | 27 | — | 1637（#30） | — |
| **Qwen3.8 27B** | [256k（AA）](https://artificialanalysis.ai/leaderboards/models) | 见官方说明 | 20 | 54.0 / 69.3 / 15.9 | 1590（#45） | -6.4 |
| **GLM-5.4**（AA 暂未收录） | [1M](https://docs.bigmodel.cn/cn/guide/models/glm-5.4)（128K） | 文本、图像、视频、文件 | — | — | — | — |

注：各榜思考档位（effort）不同，详见配图；Qwen3.8 27B 的 LB 精确加权值 54.05（网页显示 54.0），仅作小参数参照。

五条规格边界：
- **1M 分配不同**：GPT-6.2 为 922K 输入+128K 输出；Gemini 4 共享 1M，默认同步输出 65K（开 long decode 可突破）。
- **托管 ≠ 模型卡**：Step 5 Preview 托管输出限 **64K**；Qwen4-Max 思考 262K/非思考 131K（AA 标 984k）；GLM-5.4 在 ZCode 约 966K 自动压缩属客户端策略。
- **多模态以端点为准**：Muse Ember、Hy4 官方含视频/音频，AA 页仅列图文；GLM-5.3 纯文本，5.3-Flash 含图，5.4 含图/视频/文件。
- **权重、许可与 API 分开**：Muse Wonder Full 仅限订阅、无公开 API；Kimi/MiniMax/Hy4/Step 为自定义或社区许可，MIT 代表为 DeepSeek 1017、MiMo-V2.6 RL。
- **Fable 5.2 约束**：自适应思考不可关、禁强制工具调用（报 400）、默认 30 天数据保留（未授权不适用 Legacy ZDR）；Mythos 5.2 仅面向验证机构。

## 二、旗舰对决与代际真相

AA v5.0.2 等权测知识、编程、科学与推理（[方法](https://artificialanalysis.ai/methodology/intelligence-benchmarking)），**Fable 5.2**（65）领跑；偏工程设计的 **LiveBench 2.0** 由 **Gemini 4 Neon**（87.4）夺冠。三强分工明确：**Fable 5.2** 专攻复杂知识与超长程；**Neon** 最全能、原生全模态且任务费 6.44 美元；**GPT-6.2 Astra** 最偏纯代码工程（4.00 美元），长程偏弱。

![AA Intelligence Index v5.0.2，2026年11月25日读取，27款有成绩候选模型按整数分降序](assets/aa-intelligence.png)

图源：[AA 模型榜](https://artificialanalysis.ai/leaderboards/models)（v5.0.2，11/25 重绘；GLM-5.4 未收录；斜纹示无公开 API）。

**不必死磕 `max`**：据 [AA 对比](https://artificialanalysis.ai/models/comparisons)，**Fable 5.2** 降到默认档 `high` 仍 62 分，费用从 26.54 降至 **9.08 美元**（-66%）；**Astra** 降到 `xhigh` 同为 62 分、费降至 **2.52 美元**，且 Terminal-Bench 4.1 与 FrontierCode-AA 2.0 反超 `max`。

**同版 LiveBench（11/06）代际实情**：

| 代际对比（新 vs 旧） | Effort | 总分 | Coding | 长程 | Research | 取舍 |
|---|---|---:|---:|---:|---:|---|
| **Fable 5.2** vs 5.1 | xhigh/max | +0.9 | **-10.5** | **+8.7** | **+6.0** | 倾斜长程与研究，单步代码降（effort 不同） |
| **GPT-6.2 Astra** vs 6 | max/max | +0.6 | **+4.4** | **-3.9** | +0.9 | 代码强、成功费 5.33→1.94 美元，长程略退 |
| **GPT-6.2 Sol** vs 6.1 | max/max | -0.9 | **+1.6** | -1.1 | +0.1 | 代码略升、折算费 0.83→0.52 美元 |
| **Kimi K3.1 Pro** vs K3 | max/max | **+3.7** | **+14.7** | **+2.7** | +2.3 | 升级最全面，编程短板大补 |

来源：[LiveBench 2.0](https://livebench.ai/)（11/06）。Fable 5.1 切 5.2 前需测单步改代码；旧 Astra、Kimi K3 升级最稳。

## 三、代码修复、长程 Agent 与前端成品

### 修 Bug vs 跑长程

![LiveBench 2.0 Coding 与 Long Agentic 分项对比，22款模型按 Long Agentic 降序](assets/livebench-coding-agentic.png)

图源：[LiveBench 2.0](https://livebench.ai/)（11/06，11/26 核对重绘；6 款缺项）。

**长程 80+ 仅 Fable 5.2（82.9）和 Neon（82.6）**，甩开 Opus 5.5 近 10 分；**Terra**、**DeepSeek 1017** 代码强但长程暴跌，适拆细+单测验收；**国产最大差距在长程**，最高 **Qwen4-Max**（46.6）仍略逊 Haiku 5.5（47.9）。其余亮点：**Browser** 看 Neon（95.6）、Terra（93.1）、Astra（93.0），低价档 Qwen4（80.7）/MiniMax（80.6）突出；**Data Analysis** Carbon（86.5）居首，Sonnet（59.5）/Haiku（53.1）偏弱；**Reasoning** Argon（95.1）第一，Qwen4（92.2）平 Opus 5.5。[DeepSWE](https://deepswe.datacurve.ai/) 停在 9/22，不搬运。

### KingBench 4：GLM-5.4 首批工程实测

[AICodeKing 11/23 的 KingBench 4 实测](https://x.com/aicodeking/status/2124731584490111224)中，**GLM-5.4 Max（代号 `GLM X Preview`）得 33.2/60，排第 7/19**，介于 Astra（33.6）与 Sol 6.1（33.0）之间。

![KingBench 4 个人早期工程实测：19款模型汇总成绩，含完整测试条件脚注](assets/kingbench4-aicodeking.webp)

图源：[AICodeKing 原帖](https://x.com/aicodeking/status/2124731584490111224)（2026-11-23，strict-v2，6 任务满分 60，无赞助；图中 Qwen 4 Max 为 Preview）。

须连同脚注读：GLM-5.4 任务 01/02 用澄清提示词重跑，**同提示词总分 31.8**；01/02/03/05 由 Neon 评、04/06 自评，各模型条件未完全统一。第 7 名仅对应此图，不与 AA/LB 换算，但为 GLM 套餐用户提供了实测参考。

### 前端网页开发：Claude 双雄领跑，Qwen4-Max 进前十

![Arena WebDev Overall 27款候选模型得分与95%置信区间](assets/arena-webdev.png)

图源：[Arena WebDev Overall](https://arena.ai/leaderboard/code/webdev)（11/23 全榜，11/26 展开 163 条人工排名重绘，不含 AutoEval；GLM-5.4 未上榜）。

按 95% 置信区间分三档（分数与区间见上图）：**第一档** Fable 5.2 与 Opus 5.5 区间重叠，Opus 5.5 单价减半、P50 费更低（8.99 vs 11.78 美元），纯前端性价比远胜；**第二档** Sonnet 5.5、Carbon、Neon、Astra、Sol 与 **Qwen4-Max（#9）** 共处 1737–1784 宽带，Qwen4-Max 已具海外主力级前端实力，但 P50 费 4.18 美元偏高；**低价原型档**看 Kimi Pro、DeepSeek 1017、Hy4 与 MiMo-V2.6-Flash（P50 仅 0.05 美元）。

## 四、知识可靠性与幻觉陷阱

[AA-Omniscience v1.1](https://artificialanalysis.ai/evaluations/omniscience)（3000 题）按**答对加分、答错倒扣、弃答不扣**计净分，负分即胡编多于答对。

![AA-Omniscience v1.1 知识准确率与知识净分对照，22款模型按知识净分降序](assets/knowledge-reliability.png)

图源：[AA-Omniscience v1.1](https://artificialanalysis.ai/evaluations/omniscience)（11/25 复算一致；原站“幻觉率”分母为非正确回答，上图直出全题准确率与净分）。

- **懂得多 ≠ 不会就闭嘴**：**Fable 5.2** 靠 79.1% 准确率第一；**Gemini 4 Neon/Carbon/Hydrogen** 准确率低于 Astra/Opus，但非正确题胡猜仅 8.5%–14.4%，净分大幅反超。
- **Hydrogen vs Hy4 警示**：两者答对率几乎相同（50.5% vs 50.0%），净分却为 **46.3 vs 5.4**——无搜索兜底时，后者人工核查成本会明显高出。
- **低价代码模型严禁无搜索直出**：**DeepSeek 1017**（0.9）、**MiMo-Pro**（-4.5）、**Luna**（-8.3）必须配检索/RAG；国产无搜索优先 **Kimi Pro**（29.9）和 **Qwen4-Max**（27.7）。

## 五、国产阵营横评与海外主力速览

以下按同一任务质量、长程、知识可靠性与接入成本标准横评（分数见总表，API 实时价见第六章）：

- **Qwen4-Max（国产综合/长程/前端标杆）**：[11/16 发布](https://www.alibabagroup.com/en-US/document-2060139246777270272)（2.4T/71B MoE，图/视频输入，思考输出 262K），在国产组五线领先，是最全面的国产云端主力。仅开放 API，且 AA 评测累计输出 127M tokens 偏多，高思考档需实测账单。入口：[百炼 Coding Plan](https://api.dreamfree.space/c/s/cpyqbailianc/20261125)、[百炼 Token Plan](https://api.dreamfree.space/c/s/cpyqbailiant/20261125)。
- **Kimi K3.1 Pro（国产 AA 与知识第一）**：[96 片权重](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)落地（自定义许可），擅长复杂理解与带图文档；短板是标准版慢（35 tok/s），提速须切翻倍价 Highspeed。了解：[Kimi Code 介绍](https://codingplan.fyi/platforms/kimi/)；入口：[Kimi / Kimi Code](https://api.dreamfree.space/c/s/cpyqkimi/20261125)。
- **DeepSeek 1017（国产修代码首选）**：MIT 开源、170 tok/s，[11/18 起](https://api-docs.deepseek.com/quick_start/pricing/)搜索抓取免调用费叠加非高峰半价，修 Bug/补单测极强；避开长程与无搜索问答。了解：[DeepSeek API 介绍](https://codingplan.fyi/platforms/deepseek-official/)；入口：[DeepSeek 按量入口](https://api.dreamfree.space/c/s/cpyqdeepseek/20261125)。
- **GLM-5.4 / 5.3（套餐先测多模态，按量等开放）**：11/23 发布的 [GLM-5.4](https://z.ai/blog/glm-5.4) 补齐图/视频/文件输入，国内 Coding Plan 与 [Z.ai 国际套餐](https://docs.z.ai/devpack/latest-model)已可用（[FAQ](https://zcode.z.ai/en/docs/qa) 注明有周限额用户使用 5.4 的可用额度为 5.3 的 1.5 倍，旧 V1 不参与）；按量 API 与权重待评估，公开榜未收录（KingBench 见第三章）。5.3 仅作存量过渡。了解：[GLM Coding Plan 介绍](https://codingplan.fyi/platforms/zhipu/)；入口：[GLM 国内](https://api.dreamfree.space/c/s/cpyqzhipu/20261125)、[智谱国际版](https://api.dreamfree.space/c/s/cpyqzai/20261125)。
- **Tencent Hy4 正式版（开源 AA 第二）**：[770B/49B 权重](https://github.com/Tencent-Hunyuan/Hy4)（Tencent Hy License）新增视觉、97 tok/s，但缺 LB 且知识净分 5.4，事实类需配搜索。入口：[腾讯云入口](https://api.dreamfree.space/c/s/cpyqtengxun/20261125)。
- **低价国产三选**：**MiMo-V2.6**（MIT 全模态）极便宜但极慢（AA 估算 48.8/60.9 分钟），仅适离线批处理（入口：[小米 MiMo](https://api.dreamfree.space/c/s/cpyqmimo/20261125)）；**MiniMax-M3.1-Flash**（48 片社区许可权重）131 tok/s 且 Browser 80.6，适合轻量浏览器自动化（了解：[MiniMax M Plan 介绍](https://codingplan.fyi/platforms/minimax/)；入口：[MiniMax 套餐](https://api.dreamfree.space/c/s/cpyqminimax/20261125)）；**Step 5 Preview** 托管限 64K、长程弱，仅留存量短任务（入口：[阶跃星辰](https://api.dreamfree.space/c/s/cpyqstepfun/20261125)）。
- **海外日常与高频主力**：**GPT-6.2 Sol**（任务费 1.01 美元）为日常默认基准，**Terra**（限 API/Work/Codex）专打明确代码与屏幕操作（了解：[Codex 介绍](https://codingplan.fyi/platforms/codex/)；入口：[ChatGPT / Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261125)）。**Carbon** 11/30 前优惠性价比极高，**Hydrogen**（含免费层）为低预算高可靠文档黑马。**Opus 5.5** 是前端/修代码半价旗舰，**Haiku 5.5** 100K 内极省且长程压国产（了解：[Claude Code 介绍](https://codingplan.fyi/platforms/claude/)；入口：[Claude 订阅](https://api.dreamfree.space/c/s/cpyqclaudeup/20261125)）。**Muse Ember**（AA 估算仅 3.4 分钟、0.14 美元）是高频极速黑马；**Muse Wonder** 与 **Grok 4.7** 偏贵。

## 六、成本与真实账单边界

单价低不等于账单低，思考啰嗦会成倍放大 token。同快照 AA 任务费对比：**Fable max / Astra max ≈ 6.64 倍**（26.54 vs 4.00 美元），**Sol max ≈ Astra 的 25.3%**（1.01 美元），**DeepSeek 1017 ≈ Sol 的 59.4%**（0.60 美元）。

![AA v5.0.2 加权任务费用（对数轴）与综合分并列对比，26款有费用模型按费用升序](assets/aa-cost-quality.png)

图源：[AA 模型榜](https://artificialanalysis.ai/leaderboards/models)（v5.0.2，11/25 重绘；左轴对数刻度；Wonder Full 与 GLM-5.4 缺费）。

官网实时 API 价目（**输入 / 缓存命中 / 输出**，每百万 tokens，原币种不折算，11/25–26 核对）：

| 模型 | 实时价（输入/缓存/输出） | 关键门槛与生效条件 | 来源 |
|---|---|---|---|
| **Claude Fable / Opus / Sonnet** | 8/0.20/40、4/—/20、2/—/10 美元 | Fable Batch 半价、Fast 16/80、缓存写 10/16 | [Anthropic](https://platform.claude.com/docs/en/models/fable-5-2/overview) |
| **GPT-6.2 Astra / Sol / 6.1 Terra** | 8/0.40/40、2/0.10/10、1/0.05/5 美元 | **>272K** 整请求输入缓存 ×2、输出 ×1.5；Batch 半价 | [OpenAI](https://developers.openai.com/api/docs/pricing) |
| **Gemini 4 Neon / Hydrogen** | 3/0.15/15、1.50/0.075/7.50 美元 | Neon 无免费层；Hydrogen 有免费层、Batch 半价 | [Google](https://aistudio.google.com/docs/pricing) |
| **Gemini 4 Carbon / Argon** | 2/0.10/10 美元（**至 11/30**） | **12/1 起翻倍至 4/0.20/20**（AA 按 4/20 计） | [Google](https://aistudio.google.com/docs/pricing) |
| **Kimi K3.1 Pro** | 2/0.20/10 美元 | Highspeed 翻倍至 **4/0.20/20** | [Kimi](https://platform.kimi.ai/docs/pricing/chat) |
| **Qwen4-Max** | 1.413/—/4.24 美元（香港） | 0–1M 统一价；Virginia 1.50/4.50 | [Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing) |
| **Grok 4.7** | 2/0.50/6 美元（<200K） | **≥200K** 整请求翻倍至 4/1/12 美元 | [xAI](https://docs.x.ai/developers/models/grok-4.7) |
| **DeepSeek 1017** | 0.30/0.006/1.20 美元 | **非高峰半价 0.15/0.003/0.60**；搜索免调用费 | [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/) |
| **Claude Haiku 5.5** | 0.10/0.01/0.50 美元（≤100K） | **>100K 暴涨 5 倍**至 0.50/0.05/2.50 | [Anthropic](https://platform.claude.com/docs/en/models/haiku-5-5/overview) |
| **Muse Ember / GPT-6 Luna** | 0.10/0.004/0.50、0.10/0.01/0.50 | 高频极低价档 | [Meta](https://dev.meta.ai/) / [OpenAI](https://developers.openai.com/api/docs/pricing) |
| **MiMo Pro/Flash / MiniMax / Step** | 3/0.025/6、1/0.02/2 元；0.15/0.015/0.60 美元；7/0.70/20 元 | MiMo 按量与套餐不通用；MiniMax 强制思考；Step 输出限 64K，老用户缓存命中 0.35 元 | [MiMo](https://mimo.mi.com/docs/en-US/price/pay-as-you-go) / [MiniMax](https://platform.minimax.io/docs/pricing/overview) / [Step](https://platform.stepfun.com/docs/zh/guides/pricing/details) |

注：AA、Arena、LiveBench 费用分母独立不可互除；包月套餐额度无法由单价反推，重度用户建议实测月账单。

## 七、按任务选型与组合

| 场景 | 优先候选 | 关键取舍 |
|---|---|---|
| **长程 / 深度研究** | **Neon**、**Fable 5.2**（`high`）、**Astra**（`xhigh`）、**Opus 5.5** | 长程看 Neon/Fable，重构看 Astra；记耗时与人工接管 |
| **日常修 Bug / 单测** | **Sol**、**Terra**、**DeepSeek 1017**、**Carbon**（11/30 前） | Sol 最均衡；拆细+有单测时 Terra、DeepSeek 极省 |
| **前端 / Vibe Coding** | **Opus 5.5**、**Fable 5.2**、**Carbon/Neon**、**Sol**、**Qwen4-Max** | 顶级观感优先 Opus（半价）；平价档比 Sol 与 Qwen4 |
| **高可靠知识 / 文档** | **Fable 5.2**、**Gemini 4 全系**；国产 **Kimi Pro**、**Qwen4** | 看弃答校准；无搜索禁直出 DeepSeek/Hy4/MiMo/Luna |
| **浏览器与多模态** | 浏览器：**Neon/Terra/Astra/MiniMax**；音视频：**Gemini 4/Ember**（图视频加 **Qwen4/GLM-5.4**） | 核对端点模态；GLM-5.3 纯文本不接截图 |
| **高频 API / 批处理** | **Ember**、**Haiku**（≤100K）、**DeepSeek**、**MiMo**、**MiniMax** | Ember 最快；Haiku 控 100K；MiMo 仅离线；算含返工费 |

三套落地组合：
1. **效率优先**：日常 **Sol**（月底前 Carbon），长程/审核切 **Neon** 或 **Fable `high`**，前端 **Opus 5.5**，高频 **Ember / Haiku（≤100K）**。
2. **成本优先**：可验收代码 **DeepSeek 1017 / Terra**，前端与多模态 **Qwen4-Max**，遇硬骨头升 **Neon / Astra `xhigh`**。
3. **纯国产直连**：综合/前端 **Qwen4-Max**，文档知识 **Kimi Pro**，高频修代码 **DeepSeek 1017**；GLM 套餐用户实测 **GLM-5.4**。

## 八、总结

1. **旗舰按专长买单**：**Gemini 4 Neon** 是综合胜面最大的全能旗舰，**GPT-6.2 Sol** 是最稳日常主力；**Fable 5.2** 与 **Astra** 日常用 `high`/`xhigh` 即可。
2. **国产三足分工**：Qwen4 守综合/前端、Kimi Pro 守 AA/知识、DeepSeek 1017 守修代码，但长程与海外第一梯队仍有硬差距；GLM-5.4 全市场排位待 API 与独立榜落地。
3. **两件实操**：用 3–5 个真实任务同测“首次通过率+返工+账单”；**11/30 优惠到期前**评估 Carbon/Argon 切换，排查 Haiku（100K）与 GPT-6.2（272K）长输入加价。

---

模型与产品信息：[Coding Plan](https://vibecoding.dreamfree.space/) · [本期原文](https://vibecoding.dreamfree.space/articles/model_comparisons/20261125/)
