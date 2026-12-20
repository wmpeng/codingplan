# Gemini Helium 发布，API 单价没变，为什么同样跑到 50 分能省约 37%？

**更新日期 2026.12.19**

> **本次核心更新**
> - **单价不变、分档重塑**：标准 API 与 Hydrogen 同价，但在 Artificial Analysis（下称 AA）v5.1 指数上，默认 `high` 档跑到 50 分，加权单任务均价约 15.96 元，比 Hydrogen `xhigh`（同为 50 分，约 25.27 元）低约 36.8%。
> - **同档反而略贵**：同样开到 `xhigh`，Helium 从 50 分升至 55 分，单任务均价从约 25.27 元升至约 26.60 元，增幅约 5.3%。
> - **终端与知识题分化**：AA 测得 Terminal-Bench 4.1 达 62%（领先 Opus 5.5 的 59%），但知识题最高档准确率升至 56% 的同时，幻觉率也从 8% 升至 18%。
> - **规格与入口**：稳定 ID 为 `gemini-helium`，输入输出共用约 1M（1,048,576 tokens）窗口，API 提供五档推理，模型也在 AI Studio、Antigravity 和 Gemini 应用等入口逐步开放。

2026 年 12 月 18 日，[Google 正式发布 Gemini Helium](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/)，截至本期发布日（12 月 19 日），[AA 独立评测](https://artificialanalysis.ai/articles/gemini-helium)与 [OpenRouter](https://api.dreamfree.space/c/s/cpyqopenrouter/20261219_gemini_helium) 均已确认模型上线。对正在用 Hydrogen 写代码的开发者来说，这次变化的核心不在账面单价调整，而在同样预算下能买到哪一档分数：**达到相同的 50 分，Helium 默认 `high` 档比 Hydrogen `xhigh` 省约 36.8%；但如果两边都开到最高档 `xhigh`，Helium 分数升到 55 分，平均单任务成本反而高了约 5.3%。** 本文围绕分档成本、编程与知识题反差、接入规格与成本算例展开。

## 一、分档表现与任务成本：同分能省多少，同档又贵在哪？

[AA 智能指数 v5.1](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1) 综合了 9 项评测。三幅图的蓝线都是 Gemini Helium，从左到右依次是 `minimal`、`low`、`medium`、`high` 和 `xhigh`。横轴每往右一格，任务成本翻一倍。比较同一分数时，位置越靠左，成本越低。

![Gemini Helium 五个思考档位的任务成本与 AA 智能指数，分别对比 Hydrogen 和 Neon、GPT-6.2 Sol 和 GPT-6.3 Astra、Claude Opus 5.5 和 Fable 5.2。](assets/helium-aa-cost.png)

图片来源：[Artificial Analysis](https://artificialanalysis.ai/#intelligence-efficiency-tabs)（按原图点位近似重绘，1 美元约合 7 元人民币）

以下金额按 [AA 发布时的评测数据](https://artificialanalysis.ai/articles/gemini-helium)折算，代表评测任务的加权平均成本。实际修复一个 Bug 要花多少钱，还得看代码量和重试次数。

- **同分比较（50 分）**：Helium 默认 `high` 档单任务约 15.96 元，对比 Hydrogen `xhigh` 的约 25.27 元，成本降幅为 36.8%。Google 在发布博客里另行提到的“默认档相对旧最高分减少超过 40% 输出”属于输出 token 量指标，与加权任务总成本不是同一口径。
- **同档比较（`xhigh`）**：Helium `xhigh` 比 Hydrogen `xhigh` 高 5 分（50 → 55），平均单任务成本却从约 25.27 元微升至约 26.60 元（+5.3%）。如果直接把原有 Hydrogen `xhigh` 流程原样换成 Helium `xhigh`，省钱不一定发生，买到的是更高的分数上限。
- **跨厂同分与更便宜的近分选项**：同样跑到 55 分，Helium `xhigh`（约 26.60 元）约为 Claude Opus 5.5 `max`（约 83.93 元）的 31.7%，省约 68.3%。不过在接近分数段里，**GPT-6.2 Sol `max` 以约 7.98 元拿到 54 分**，成本只有 Helium `xhigh` 的约三分之一、默认 `high` 的一半。往上看，Neon `xhigh`（59 分）、GPT-6.3 Astra `max`（61 分）和 Claude Fable 5.2 `max`（62 分）上限更高，但任务均价也明显跳升。综合指数同分只说明加权表现接近，不能直接推出编程或终端能力相同。

## 二、编程表现、社区实测与知识题取舍

谈 agentic coding（智能体编程）时，先要分清两家机构各自的评测环境，避免把不同口径的数字拼在一张表里。

![Gemini Helium 与 Hydrogen、GPT-6.1 Terra、Claude Sonnet 5.5 官方评测对比](assets/gemini-helium-evals.png)

图片来源：[Google](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/)

### 1. SWE-sweep 两套环境与终端成绩分开看

上图的 **SWE-sweep**（无提示代码库缺陷查找与修复，按子任务加权得分）列出了两套独立环境，按 [DeepMind 评测方法说明](https://deepmind.google/models/evals-methodology/gemini-helium/)，只能在各自一行内横向比较：

- **mini-SWE（100 题、每题一次；Hydrogen 最高档取公开榜）**：Helium `xhigh` 为 9.1%，Hydrogen `xhigh` 为 5.3%。
- **Antigravity CLI（并行子代理，两款均为 Google 自测）**：Helium `xhigh` 为 18.9%，Hydrogen `xhigh` 为 13.5%。

这两个百分比反映的是子任务加权得分，不能读作整库 Bug 修复率；也不能拿跨环境的 18.9% 除以 9.1% 去推算并行提速倍数。Google 在公告中另展示了一个 Neon 分派 25 个 Helium 测试代理的演示，适合作为多代理拆分的参考用法。此外，Google 自报内部 live coding（实时编码）中，相对 Hydrogen，Helium `medium` 预计成本低 20%–30%，`xhigh` 单轮最快达两倍速度，重复读文件减少 54%，取消或撤回编辑减少 40%，以上均属于厂商内部数据。

到了 **Terminal-Bench 4.1**，官方图与 AA 独立评测给出了两组不可混表的数值：Google 图中采用 Antigravity CLI 多次试验并按违规判零调整，Helium 为 60.0%、Hydrogen 为 59.7%；而 [AA 报告](https://artificialanalysis.ai/articles/gemini-helium)测得的对应成绩为 **Helium `xhigh` 62%、Hydrogen `xhigh` 55%、Claude Opus 5.5 `max` 59%**。两套运行框架与计分规则不同，不能把分差简单归因于某单一工具。横向对比 Opus 5.5 时统一采用 AA 的独立口径：Helium 最高档比 Opus 5.5 `max` 高 3 个百分点，比 Hydrogen `xhigh` 高 7 个百分点。

### 2. 社区单样本实测：快了，但仍有边界漏测

Reddit `r/AntigravityGoogle` 社区作者 TaurusGold 在 [原帖](https://www.reddit.com/r/AntigravityGoogle/comments/1yo0cq3/i_tested_gemini_helium_high_vs_neon_medium_in/)中用 Antigravity CLI 1.6.0 做了一组对照：同一提示词、新会话、不调用工具也不改仓库，实现一个 Node.js 文件路径分类小题，对比 **Helium `high` 与 Neon `medium`**：

- **首轮**：Helium 用时 42.7 秒，Neon 用时 67.6 秒；双方自写测试均通过，独立检查分别为 33/35 和 31/35，且两款都在额外测试中漏掉了 Windows 路径边界。
- **第二轮**：独立检查为 64/68 对 63/68，自写测试上 Helium 跑出 14/15（出现一项自测失败），Neon 为 13/13 全过。

这是单次、跨档位、未独立复现的个人小题样本，只能提示“即使写对主逻辑也可能漏平台边界”，不能据此推断两款模型的长期胜率或固定速度差。

### 3. 知识题准确率与幻觉率同向抬头

根据 [AA 评测](https://artificialanalysis.ai/articles/gemini-helium)与 [AA-Omniscience v1.1 方法说明](https://artificialanalysis.ai/evaluations/omniscience)，Helium `xhigh` 的知识题准确率从 Hydrogen `xhigh` 的 **50% 升至 56%**，但幻觉率也从 **8% 升至 18%**；低至 `minimal` 档时，幻觉率达到 **59%**。

需要留意分母：**该基准的幻觉率分母是“错答 + 部分回答 + 未作答”之和**，并非全部请求数量，因此 59% 不能直接理解成“十次请求里将近六次出错”。由于目前未同步看到对应的作答率数字，也无法推测模型是否因为更少拒答而推高了幻觉比例。另外，Google 内部报告的“代码编辑中虚构陈述减少”针对的是编程修改场景，与开放知识题评测维度不同，不能合并得出“全场景更少胡说”的结论。

## 三、怎么用：规格、开放入口与 API 成本算例

### 1. 模型规格与可用入口

- **模型 ID 与窗口**：稳定版 ID 为 `gemini-helium`（不加版本号 4），据 [AI Studio 模型文档](https://ai.google.dev/gemini-api/docs/models/gemini-helium)与[更新说明](https://ai.google.dev/gemini-api/docs/whats-new-gemini-helium)，输入和输出**共用 1,048,576 tokens（约 1M）窗口**，默认单次输出上限为 65,536 tokens（包含在总窗口内，不能叠加到窗口之外）。支持文本、图像、视频和语音输入，文本输出。
- **五档 reasoning effort（推理档位）**：提供 `minimal`、`low`、`medium`、`high`（默认）与 `xhigh`。简单信息提取可先试 `minimal`，常规编码从 `high` 起步，复杂多步任务再评估 `xhigh`。
- **官方入口**：API 的 GenerateContent 与 Interactions 均提供免费层与付费层（API 免费层独立计配，不等于个人订阅附带 API 余额），AI Studio、[Google Antigravity](https://codingplan.fyi/platforms/google-ai/) 与 Gemini 应用逐步开放；搜索的 AI Mode 仅限 Google AI Pro 与 Ultra 订阅者。按 [Google 官方说明](https://support.google.com/googleone/answer/18648722?hl=en)，Gemini 普通聊天里免费用户仅走 Auto（可能路由给 Helium，也可能分给轻量模型），Plus 起可手动选择 Helium；Tasks 页面四档方案均列出 Helium。官方未给出固定每日调用次数，按实际界面配额使用。
- **第三方路由**：开发者也可通过 [OpenRouter](https://api.dreamfree.space/c/s/cpyqopenrouter/20261219_gemini_helium) 接入，页面列出 Google AI Studio 与 Vertex 两条标准线路，按标准同价计费，另提供不同服务等级选项。

### 2. 标准 API 价格与缓存命中算例

据 [Gemini API 定价页](https://ai.google.dev/gemini-api/docs/pricing#gemini-helium)，Helium 标准版价格与 Hydrogen 一致，仅支持 implicit caching（隐式缓存），工具调用另计，不含后续缓存政策变动。以下单价按 1 美元约合 7 元人民币折算，单位为 **元 / 百万 tokens**：

| 计费项 | 标准价（约元 / 百万 tokens） |
| --- | ---: |
| 未缓存输入 | 10.50 |
| 隐式缓存命中输入 | 0.525 |
| 输出（含思考 token） | 52.50 |

以一次典型的代码阅读与修改请求为例，假设共 **10 万输入 tokens + 1 万计费输出 tokens**：

- **全部未命中缓存**：0.1 × 10.50 + 0.01 × 52.50 = 1.05 + 0.525 ≈ **1.58 元**（精确值 1.575 元）。
- **其中 9 万输入命中缓存、1 万未命中**：0.09 × 0.525 + 0.01 × 10.50 + 0.01 × 52.50 = 0.04725 + 0.105 + 0.525 ≈ **0.68 元**（按上述折算单价计算为 0.67725 元），较全未命中降低约 57.0%。

上述只是算术示例：由于只支持隐式缓存，实际命中比例没有保证；同时输出计费包含思考 token，在 `xhigh` 档下输出占比可能远高于本例，最终账单仍以实际调用日志为准。

## 四、选型与试用建议

不建议单凭综合分提升或局部降本就做全量替换，可按实际任务分开试跑并保留对照记录：

- **做结构化提取、短文本批处理**：先拿 `minimal` 或 `low` 档跑小批样本，抽检事实准确性与字段完整性，留意低档在开放知识题上较高的幻觉风险，必要时为不确定字段加校验规则。
- **做日常改代码、单模块排障**：从默认 `high` 档起步，挑选仓库里近期已合并的真实改动，和现用的 Hydrogen `xhigh`、GPT-6.2 Sol 对比端到端费用、返工轮次与边界用例覆盖。
- **做多步终端任务、跨文件排查**：遇到 `high` 卡壳时再切到 `xhigh`，用同一批任务检查能否减少重试和人工介入。AA 评测中，Helium 从 `high` 升到 `xhigh`，平均任务成本从约 15.96 元升至约 26.60 元，增加约 66.7%；如果工作流依赖多代理拆分，可核查所用客户端是否支持类似分工。
- **做开放问答或知识检索**：不要把代码编辑表现直接套用到事实核查任务上，搭配外部检索或引用核对，关注答案是否出现未经证实的细节。

**相关入口与原始来源**：官方公告见 [Introducing Gemini Helium](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/)，标准计费见 [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-helium)，独立分档评测见 [Artificial Analysis 报告](https://artificialanalysis.ai/articles/gemini-helium)，第三方调用入口见 [OpenRouter](https://api.dreamfree.space/c/s/cpyqopenrouter/20261219_gemini_helium)。
