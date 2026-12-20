# 2026年11月 Coding Plan与API平台全面对比｜智谱、MiniMax、Kimi、DeepSeek、OpenCode、字节方舟、阿里百炼

**更新日期：2026年11月26日**  
数据与持续更新：[https://vibecoding.dreamfree.space](https://vibecoding.dreamfree.space)

**本期变化**

- [智谱 AI](https://api.dreamfree.space/c/s/cpyqzhipu/20261126) 现已接入 **GLM-5.4**，国内三档连续包月仍为 ¥118 / ¥538 / ¥1,078；**GLM-5.3-Flash** 于 11 月 24 日至 12 月 24 日基础系数减半，非高峰时段继续减半，但 Flash 活动容量不代表 GLM-5.4 额度。
- [OpenCode](https://api.dreamfree.space/c/s/cpyqopencode/20261126) 公开列表异步加载后展示 31 个模型，GLM-5.3 月额度为 \$200 / \$400、Kimi K3.1 Pro 为 \$60 / \$120（暂未列 GLM-5.4），并新增每月每席 \$20 的 **Teams**（至少 2 席）；Plus 月费是 Go 的 4 倍，而这两款主力模型额度仅 2 倍。
- [阿里·百炼 Token Plan](https://api.dreamfree.space/c/s/cpyqbailiant/20261126) 自 11 月 9 日起上调四档月 Credits 至 20,000 / 45,000 / 80,000 / 200,000，Pro 月费从 ¥499 降至 ¥312；Lite / Essential 新客首月 ¥19.5 / ¥39.5 至 11 月 30 日，Standard / Pro 附赠独立计量的 Harness 工具月度额度。
- [字节·方舟](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126) 的 Coding 支持表已加入 GLM-5.4，[Agent Plan](https://api.dreamfree.space/c/s/cpyqfangzhout/20261126) 的标准 DeepSeek Flash 自 11 月 25 日起系数下调至 0.75 AFP/万，GLM-5.4（3.6 AFP/万至 12 月 7 日）与 K3.1 Pro（五折 3.5 AFP/万至 2027 年 1 月 31 日）限时活动仍在持续。
- [Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261126) 已上线 GPT-6.2，Pro \$100 / \$500 额度翻倍而 Plus 不变；[Claude Code](https://api.dreamfree.space/c/s/cpyqclaudeup/20261126) 仅**已验证的 Ultra（\$200）**取消独立 5 小时限制，两者均**中国大陆不可用**且仍受周池约束。
- [DeepSeek 官方 API](https://api.dreamfree.space/c/s/cpyqdeepseek/20261126) 自 11 月 18 日 12:00 起，模型调用触发的服务端搜索/抓取工具本身不再单独收费（返回内容计入模型 Token），独立 Search / Fetch API 仍为 ¥5/千次。本期全量对比新纳入 [Google Antigravity](https://api.dreamfree.space/c/s/cpgoogleai/20261126) 与 [Command Code](https://api.dreamfree.space/c/s/cpcommandcode/20261126)。

选 AI 编程套餐时，**先按目标模型与使用路径筛选候选，再比较续费成本和最先触发的限额**；同价升档、模型提额、取消某个短时窗口，都不自动等于对所有人更划算。

原生工程 Agent 与第三方模型聚合入口的限制完全不同：Codex、Claude Code、Antigravity 绑定自有客户端和账号地区，国内多数平台把价格切到了人民币连续包月和分模型系数。本文以同一套标准评估国内与海外的 **14 个重点平台/品牌**及 **3 个免费入口**，并在推荐旁就近标明地区可用性。文内价格与规则截至 **2026 年 11 月 26 日**核对，历史样本、平台维护记录与官网更新日期均按实际观察时间分别标明；本期未进行跨平台真实任务成功率、速度或稳定性实测，不做性能排名。

## 一、先分清四类计费方式与共享边界

同样叫“AI 编程订阅”，底层扣减逻辑、可接入工具和触发额外账单的条件差别很大：

| 计费方式 | 代表产品 | 计价与刷新机制 | 更适合的使用方式 | 额外账单与限制边界 |
| --- | --- | --- | --- | --- |
| 传统/比例订阅 | 智谱、OpenCode、MiniMax、Kimi、Codex、Claude、Antigravity、Command | 月费换取积分、相对倍数、美元使用额度或账号共享池；多有 5 小时或周窗口 | 主力编程客户端、原生 Agent、日常交互调试 | 多数限允许的编程工具；部分支持超额后付费（Extra Usage / AI credits） |
| Credits 月池 | 小米 MiMo、阿里百炼 Token Plan、方舟 Agent Plan | 固定月度 Credits 或 AFP，按模型与时段系数扣减；前两者无独立 5 小时/周限 | 月内集中消耗、白天/夜间可错峰的个人编程任务 | 仅限个人工具场景；百炼 Harness 用普通 Key 独立计量，超额 88 折后付费 |
| 请求制订阅 | 优云智算、百炼 Coding Plan Pro | 按请求次数与模型扣次倍率扣减，受 5 小时、周、月请求池控制 | 单次请求较长、请求结构稳定且需要可预期次数预算的场景 | 短请求不省次数；高扣次模型会成倍缩短可用请求数 |
| 按量 API | DeepSeek 官方 API、共绩算力 API | 预充值或后付费，按输入、缓存命中、输出及独立工具次数实时计费 | 业务后端、自动化脚本、服务器批处理、低频或波动调用 | 无订阅月费；工具返回内容会放大输入 Token，低缓存时单价迅速上升 |

**订阅 Key 不等于通用后端 API。** 智谱、MiniMax、方舟、百炼个人版、MiMo 以及多数原生 Agent 不能直接视为通用后端 API；具体用途与客户端限制应按各自条款核对；需要稳定对外提供服务时，应直接选择允许该用途的按量 API。此外，多模型入口（如 OpenCode、Command Code、方舟、智谱）展示的各模型可用量通常来自**同一个共享池**，只能反映“全跑单一模型”的理论上限，绝不可将多个模型的额度直接相加。

### 主流套餐全局概览

下表汇总截至 2026 年 11 月 26 日各平台在售主力个人方案的原币常规月费、首期活动边界、原生窗口及地区状态：

| 平台与方案 | 原币常规月价 | 首期优惠与截止/资格 | 原生额度与窗口 | 主模型与地区/购买状态 |
| --- | --- | --- | --- | --- |
| [智谱 AI](https://api.dreamfree.space/c/s/cpyqzhipu/20261126) 国内 Lite / Pro / Max | ¥118 / ¥538 / ¥1,078 | 季付 8 折、年付 7 折（整期付）；Flash 半价 11/24–12/24 | 5h 2,000/12,000/28,000；周 1万/6万/14万积分 | GLM-5.4、5.3、5.3-Flash；公开购买页可用 |
| [智谱国际版](https://api.dreamfree.space/c/s/cpyqzai/20261126) Lite / Pro / Max | \$18 / \$80 / \$168 | 季付 8 折、年付 7 折（整期付）；Flash 半价 11/24–12/24 | 与国内同为 5h/周积分窗口与同系数 | GLM-5.4、5.3、5.3-Flash；国际支付通道 |
| [OpenCode](https://api.dreamfree.space/c/s/cpyqopencode/20261126) Go / Plus / Teams | \$10 / \$40；Teams \$20/人（至少 2 席） | 首期价以结算页为准；Teams 最少 \$40/月 | 各模型美元池共享，5h 20%、周 50% | 加载后 31 模型（含 GLM-5.3、K3.1 Pro，未列 5.4）；公开可订 |
| [MiniMax](https://api.dreamfree.space/c/s/cpyqminimax/20261126) M Plan Go / Explore / Build | ¥49 / ¥119 / ¥469 | 年付省 2 个月（¥490/1,190/4,690）；10 月半价已结束 | 1× / 3× / 12× 相对用量；全模态 7 天，文本声音含 5h | M3.1 Flash（Explore/Build 含视频 H3）；公开可订 |
| [Kimi](https://api.dreamfree.space/c/s/cpyqkimi/20261126) 新会员五档（Go 至 Ultra） | ¥49 / ¥99 / ¥199 / ¥699 / ¥1,399 | 连续包年 ¥468–¥13,428（折合 ¥39–¥1,119/月） | 新会员 5h 滚动 + 共享月池，无独立周限额 | Go 无 Code；Plus 起 `k3.1-pro`；Pro 起 1M 与高速版 |
| [方舟 Coding Plan](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126) Lite / Pro | ¥40 / ¥200 | 价格与供应以控制台结算页为准 | 5h、周、月调用窗口（精确 Token 未公开） | 支持表已列 GLM-5.4（未按档拆分）；实时可购状态看控制台 |
| [方舟 Agent Plan](https://api.dreamfree.space/c/s/cpyqfangzhout/20261126) Small 至 Max | ¥40 / ¥200 / ¥500 / ¥1,000 | 首期及周期优惠以控制台结算页为准 | 月 AFP 2万/10万/25万/50万，另有 5h、周与部分日限 | Flash 0.75、5.4 限时 3.6（至 12/7）、K3.1 Pro 五折 |
| [优云智算](https://api.dreamfree.space/c/s/cpyqyyzs/20261126) Mini 至 Ultra | ¥49 / ¥99 / ¥199 / ¥499 / ¥799 / ¥999 | 按当前订购页结算 | 5h 300–6,000、周 750–15,000、月 1,900–39,000 次 | 多模型按扣次倍率消费；购买页需登录 |
| [DeepSeek API](https://api.dreamfree.space/c/s/cpyqdeepseek/20261126) 按量计费 | 按量 | 谷时为峰时半价；11/18 起服务端搜索/抓取工具本身免费 | 无订阅周池或 5h 配额，按 Token 与独立工具请求扣余额 | Flash1017、Pro0813；官方开放平台直接充值 |
| [共绩算力](https://api.dreamfree.space/c/s/cpyqgongji/20261126) 按量 API | 按量 | 公开报价页列基准价；渠道优惠看资格 | 预充值按 Token/调用扣费，无固定月费 | 公开泛型号价不自动映射日期版；控制台需登录协议 |
| [小米 MiMo](https://api.dreamfree.space/c/s/cpyqmimo/20261126) Lite 至 Max | ¥39 / ¥99 / ¥329 / ¥659 | 首次月付 88 折；包年 ¥408–¥6,948（88 折） | 月 Credits 41亿–820亿，无 5h/周限；0–8 点 0.8 倍 | V2.6 Pro/Flash（Pro/Max 含 ultraspeed）；公开可订 |
| [百炼 Token Plan](https://api.dreamfree.space/c/s/cpyqbailiant/20261126) Lite 至 Pro | ¥39 / ¥79 / ¥139 / ¥312 | Lite/Essential 新客首月 ¥19.5/¥39.5 至 11/30 | 月 2万/4.5万/8万/20万 Credits，无周限；Harness 独立计 | Qwen、DeepSeek、GLM 等；Standard/Pro 赠 Harness 额度 |
| [百炼 Coding Plan](https://api.dreamfree.space/c/s/cpyqbailianc/20261126) Pro | ¥200 | 新用户首月参考 ¥39.9，以结算页为准 | 5h 6,000 / 周 45,000 / 月 90,000 次 | 按次扣减，每日 09:30 限量补货（Lite 已停售） |
| [Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261126) 个人订阅（Free 至 Pro） | Free \$0；Go \$8；Plus \$20；Pro \$100/\$200/\$500 | 按账号开放与地区结算 | Plus 5h+周限；Pro 当前无 5h，仍受周限 | 6.2 Astra/Sol，Pro 200/500 含 Ultrafast；**中国大陆不可用** |
| [Claude Code](https://api.dreamfree.space/c/s/cpyqclaudeup/20261126) Pro / Max / Ultra | \$20 / \$100 / \$200 | Pro 年付预收 \$200；地区税费另计 | Pro/Max 双窗；已验证 Ultra 取消 5h，仍受周限 | Fable：Pro 另购 usage credits，Max/Ultra 最多占周池一半；**中国大陆不可用** |
| [Google Antigravity](https://api.dreamfree.space/c/s/cpgoogleai/20261126) 个人订阅 | \$0 / \$19.99 / \$99.99 / \$199.99 | 黑五横幅最高 50%，资格及价以登录结算为准 | 免费周刷新；Pro/Ultra 5h 刷新并受周限制 | Gemini 4 系列与 Claude 5.5；**中国大陆及香港未在支持列表** |
| [Command Code](https://api.dreamfree.space/c/s/cpcommandcode/20261126) Go 至 Max 20× | \$1 / \$10 / \$20 / \$100 / \$200 | 无公开首期折扣 | 5h 与 7 天窗口 + 单模型月美元池共享 | Go 仅限客户端（\$6–\$10/模型）；Max 含 Opus/Fable 池 |

**年付均价与首期折扣不等于月付续费成本。** 页面展示的季付、年付“折合每月价格”需要一次性支付完整周期，且往往不可中途退款；对比长期成本时，应以连续包月原价和自己能实际满足资格的续费档位为准。

## 二、平台与套餐逐一对比

![2026年11月AI编程套餐六项关键变化](assets/plan-changes-20261126.png)

*制作与数据整理：[Coding Plan](https://vibecoding.dreamfree.space)。按 2026 年 11 月 26 日各平台官方规则与页面整理，具体价格、地区与资格以结算页为准。*

下表是 14 个重点平台/品牌的横向索引。星级是本文结合模型/工具匹配度、原生可用量与续费成本、接入限制和规则清晰度给出的编辑评价，不代表统一任务实测名次：

| 平台 | 综合评分 | 购买状态 | 计费方式 | 核心特点 | 适合人群 |
| --- | --- | --- | --- | --- | --- |
| [智谱 AI](https://api.dreamfree.space/c/s/cpyqzhipu/20261126) | ★★★★☆ | 公开购买页可用 | 积分订阅 | 模型能力强，旗舰额度偏少；Flash 限时半价 | 看重 GLM-5.4 原生体验的开发者 |
| [OpenCode](https://api.dreamfree.space/c/s/cpyqopencode/20261126) | ★★★★★ | 开放，新增 Teams | 美元共享订阅/按量 | 多模型聚合；Go 适合先试，Plus 买更高总量 | 需要多模型切换的个人与小团队 |
| [MiniMax](https://api.dreamfree.space/c/s/cpyqminimax/20261126) | ★★★★★ | M Plan 开放；老订阅仅续费 | 相对用量订阅 | 49 元入门价稳定，1/3/12 倍结构清晰 | 低预算高频日常开发与多模态用户 |
| [Kimi](https://api.dreamfree.space/c/s/cpyqkimi/20261126) | ★★★★☆ | 新五档开放；Plus 起 Code | 会员共享月池 | 权限分级比低价更关键；新套餐无周限额 | 偏好 K3.1 Pro 与 1M/高速档的开发者 |
| [方舟 Coding/Agent](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126) | Coding ★★★★★ / Agent ★★★☆☆ | 有订阅说明，实时供应看控制台 | 调用估算 / AFP 积分 | Coding 含 5.4 但用量未知；Agent Flash 降到 0.75 | 国内多模型切换或需 Harness 与多模态的用户 |
| [优云智算](https://api.dreamfree.space/c/s/cpyqyyzs/20261126) | ★★★★☆ | 六档公开，购买页需登录 | 请求池订阅 | 六档请求窗口与扣次清楚，定位补充通道 | 请求结构稳定、想按次控预算的用户 |
| [DeepSeek](https://api.dreamfree.space/c/s/cpyqdeepseek/20261126) | ★★★★★ | 官方 API 开放 | 按量 API | 无月费弹性计价，11/18 起服务端工具免调用费 | 业务后端、自动化脚本与波动负载 |
| [共绩算力](https://api.dreamfree.space/c/s/cpyqgongji/20261126) | ★★★★☆ | 公开报价可用；广场需登录 | 按量 API | 保留独立按量入口，精确目录须控制台确认 | 需要多渠道按量算力并核对路由的用户 |
| [小米 MiMo](https://api.dreamfree.space/c/s/cpyqmimo/20261126) | ★★★★☆ | 四档公开可订 | 月 Credits 池 | 无 5h/周限；夜间 0.8 倍，ultraspeed 系数 10 倍 | 能利用月池与夜间集中消耗的文本开发者 |
| [阿里·百炼](https://api.dreamfree.space/c/s/cpyqbailiant/20261126) | ★★★★☆ | Token 开放；Coding 看补货 | 月 Credits / 按次 | 四档大幅提额且 Pro 降价；Harness 独立计费 | 阿里生态开发、大月池及多模态需求 |
| [Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261126) | ★★★★★ | 中国大陆不可用 | 共享订阅 + Credits | 原生工程工作流；6.2 升级且 Pro 100/500 翻倍 | 支持地区内的重度代码库工程开发者 |
| [Claude Code](https://api.dreamfree.space/c/s/cpyqclaudeup/20261126) | ★★★★☆ | 中国大陆不可用 | 共享订阅 + Usage Credits | 已验证 Ultra 无 5 小时限制；Fable 限周池一半 | 支持地区内偏好 Claude 长任务的用户 |
| [Google Antigravity](https://api.dreamfree.space/c/s/cpgoogleai/20261126) | ★★★★☆ | 中国大陆及香港未在支持列表 | 5h/周共享订阅 + AI credits | Gemini 4 原生 Agent + Claude 5.5 组合 | 支持地区内使用 Gemini/Claude 生态的个人用户 |
| [Command Code](https://api.dreamfree.space/c/s/cpcommandcode/20261126) | ★★★★☆ | 五档公开，支持多种支付 | 模型级美元池订阅 | \$1 客户端入门体验；模型级上限差异明显 | 想低成本试用多模型客户端或集中跑单模的用户 |

**本文条件换算口径说明**：下文表格中出现「综合价格（元 / M Tokens）」时，仅针对官方公开了可复算定价或扣减规则的产品计算，统一假设**输出占总 Token 的 0.5%，其余 99.5% 为输入；输入中 95% 缓存命中、5% 未命中**。这是一组比较条件，不代表所有编程任务的实际负载。美元产品按 **1 美元 = 6.8 元人民币**参考换算（本期固定假设，非实时汇率或银行卡实际结算汇率）。缺少统一分母的套餐标为「无法统一换算」。智谱按周积分×4计算的四周用量与月费仅作成本参考，不能当作自然月配额或保证单价。

### [1. 智谱 AI（附国际版）：GLM-5.4 带来强模型体验，但旗舰额度依然偏少](https://api.dreamfree.space/c/s/cpyqzhipu/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：国内 [GLM Coding Plan 购买页](https://www.bigmodel.cn/glm-coding) 公开展示连续包月、包季与包年方案；[国际版 Z.ai](https://api.dreamfree.space/c/s/cpyqzai/20261126) 以美元按相同积分体系计费，均限在官方支持的编程工具环境中调用，更完整的产品特性可参考[智谱 GLM Coding Plan 介绍](https://codingplan.fyi/platforms/zhipu/)。  
**计费方式**：5 小时动态刷新 + 每周积分窗口（从下单日起每 7 天刷新，续费不重置当前窗口）。

**核心特点**是**模型能力强，但套餐额度偏少**。智谱目前已将主力模型升级至 **GLM-5.4**，同时保留 **GLM-5.3** 与 **GLM-5.3-Flash**，并按同一套积分池与 MCP 工具（联网搜索、网页读取、开源仓库 MCP 每次各 1.2 积分）共享扣减。根据[官方套餐概览](https://docs.bigmodel.cn/cn/coding-plan/overview)，工作日 14:00–18:00（UTC+8）为高峰期，其余非高峰时段模型消耗按 50% 计费。11 月 24 日至 12 月 24 日期间（官方页面未标年份），GLM-5.3-Flash 原系数减半，非高峰在此基础上继续减半；但 Flash 的活动容量绝不能等同于旗舰 GLM-5.4 的实际耐用量。

下表按 **GLM-5.4** 四周参考量（周积分 × 4，非自然月官方固定配额）整理国内三档：

| 套餐 | 连续包月 | 季付 / 年付折合月价（整期付） | 5 小时 / 每周积分 | GLM-5.4 峰时参考量 | GLM-5.4 谷时参考量 | GLM-5.4 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- | --- |
| Lite | ¥118 | ¥94.4（8 折）/ ¥82.6（7 折） | 2,000 / 10,000 | 296.6M | 593.2M | 谷约 0.199 · 峰约 0.398 |
| Pro | ¥538 | ¥430.4（8 折）/ ¥376.6（7 折） | 12,000 / 60,000 | 1,779.6M | 3,559.2M | 谷约 0.151 · 峰约 0.302 |
| Max | ¥1,078 | ¥862.4（8 折）/ ¥754.6（7 折） | 28,000 / 140,000 | 4,152.4M | 8,304.8M | 谷约 0.130 · 峰约 0.260 |

同池下不同型号的系数差距非常显著，下表以 **Lite 档（¥118 / 月、四周 40,000 积分）** 为例对比 5.4、5.3 与 Flash 活动期：

| 模型（均以 Lite 档为例） | 输入 / 缓存 / 输出系数（积分/万 Token） | 四周参考量（峰 / 谷） | 综合价格（元/M Tokens） |
| --- | --- | --- | --- |
| GLM-5.4 | 4.6 / 1.1 / 16 | 296.6M / 593.2M | 谷约 0.199 · 峰约 0.398 |
| GLM-5.3 | 6.9 / 1.7 / 24 | 193.2M / 386.4M | 谷约 0.305 · 峰约 0.611 |
| GLM-5.3-Flash（11/24–12/24 活动） | 1.15 / 0.28 / 4 | 1,170.0M / 2,340.0M | 谷约 0.050 · 峰约 0.101 |

**国际版原币价**（[Z.ai 订阅页](https://z.ai/subscribe) 与[国际概览](https://docs.z.ai/devpack/overview)）：积分额度、峰谷规则与模型系数同国内一致，下表也以四周参考量计算成本，按实际美元通道结算：

| 国际版套餐 | 常规月付 | 季付 / 年付折合月价 | 5 小时 / 每周积分 | GLM-5.4 综合价格（按 \$1=¥6.8 展示） |
| --- | --- | --- | --- | --- |
| Lite | \$18 | \$14.4 / \$12.6 | 2,000 / 10,000 | 谷约 0.206 · 峰约 0.413（约 ¥122.4/月） |
| Pro | \$80 | \$64.0 / \$56.0 | 12,000 / 60,000 | 谷约 0.153 · 峰约 0.306（约 ¥544.0/月） |
| Max | \$168 | \$134.4 / \$117.6 | 28,000 / 140,000 | 谷约 0.138 · 峰约 0.275（约 ¥1,142.4/月） |

**优势**：原生 GLM-5.4 入口明确，积分扣减、峰谷时段和工具费公开透明；5.4 系数低于 5.3，且夜间/周末非高峰可减半。  
**不足**：长上下文、高输出或高频工具调用会更快消耗积分，仍需留意 5 小时和周积分墙；MCP 工具按次扣除也会分走代码额度；此外邀请奖励细则与端内专项加量不适合当成通用固定配额。  
**适用人群**：已经确认 GLM-5.4 贴合自身代码库与工作流，愿意把复杂改动留给旗舰、把轻量检索与常规改写分流给 Flash 或非高峰时段的开发者。

### [2. OpenCode：加载后明确提额并新增 Teams，但升 Plus 不是单位成本更低](https://api.dreamfree.space/c/s/cpyqopencode/20261126)

**综合评分**：★★★★★  
**购买状态与门槛**：公开订阅 Go（\$10/月）、Go Plus（\$40/月）与 Teams（\$20/人/月，至少 2 席起订即最低 \$40/月）。[Go 文档](https://opencode.ai/docs/console/go/)明确要求客户端具备典型 coding agent 请求特征及稳定 session ID（支持 Claude Code、Codex 原生 session header；Kimi Code 存在已知 session 支持问题）。更多产品细节见[OpenCode Go 介绍](https://codingplan.fyi/platforms/opencode/)。  
**计费方式**：跨模型比例共享订阅池（5 小时上限为对应模型月额度的 20%、周上限 50% 于 UTC 周一零点重置），可按需开启 Extra Usage 余额承接超额（Teams 默认开启）。

**核心特点**是**低档优先试、Plus 买总量而不是更低单价**。在完整渲染的 [Console Go 页面](https://opencode.ai/console/go)（共 31 个模型）中，**GLM-5.3** 的月美元限额已来到 \$200 / \$400，**Kimi K3.1 Pro** 动态加载后更新为 \$60 / \$120（部分初始渲染或缓存视图会先显示 32 模型及 K3.1 Pro \$15 / \$60，实际以加载完成后的模型表为准），而目前 31 个模型中尚未列入 **GLM-5.4**。

| 套餐 | 常规月费 | 工作区与共享规则 | 超额与支付说明 | 综合价格口径 |
| --- | --- | --- | --- | --- |
| Go | \$10（约 ¥68） | 覆盖订阅者及 workspace API keys；其他成员可用免费模型或余额 | 5h 20%、周 50%；Extra Usage 可选 | 见下表分模型元/M |
| Go Plus | \$40（约 ¥272） | 同 Go，提高各模型月美元限额 | 同 Go | 见下表分模型元/M |
| Teams | \$20/席（至少 2 席，最低 \$40/月） | 每位成员各自享有独立共享额度池（页面较 Go 每模型多 \$5） | 默认开启 Extra Usage | 不可作个人 \$20 单席购买 |

下表依据加载后页面各模型的计量单价（缓存写入在 K3.1 Pro 明确为 \$2/M 与输入同价，其余未单独列写价的模型按页面现有输入/缓存/输出数值计算）列出六款核心模型的月额度与条件换算成本：

| 模型 | Go / Plus / Teams 月限额（USD） | 输入 / 缓存读取 / 输出（USD/M） | Go 参考月量与综合价格 | Go Plus 参考月量与综合价格 |
| --- | --- | --- | --- | --- |
| GLM-5.3 | \$200 / \$400 / \$205 | 1.40 / 0.26 / 4.40 | 592.7M · 约 0.115 元/M | 1,185.5M · 约 0.229 元/M |
| Kimi K3.1 Pro | \$60 / \$120 / \$65 | 2.00 / 0.20 / 10.00 | 177.2M · 约 0.384 元/M | 354.5M · 约 0.767 元/M |
| MiniMax M3.1 Flash | \$20 / \$80 / \$25 | 0.15 / 0.015 / 0.60 | 811.6M · 约 0.084 元/M | 3,246.6M · 约 0.084 元/M |
| GLM-5.3-Flash | \$60 / \$180 / \$65 | 0.15 / 0.03 / 0.50 | 1,565.8M · 约 0.043 元/M | 4,697.3M · 约 0.058 元/M |
| MiMo-V2.6-Flash | \$60 / \$120 / \$65 | 0.14 / 0.0028 / 0.28 | 5,448.7M · 约 0.012 元/M | 10,897.5M · 约 0.025 元/M |
| DeepSeek V4.1 Flash 1017（谷 / 峰） | \$100 / \$200 / \$105 | 谷 0.15 / 0.003 / 0.60（峰 ×2） | 谷 7,519.8M（0.009 元/M）· 峰 3,759.9M（0.018 元/M） | 谷 15,039.6M（0.018 元/M）· 峰 7,519.8M（0.036 元/M） |

需要注意：DeepSeek 峰时按工作日 UTC 01:00–04:00 与 06:00–10:00 计费（即北京时间工作日 09:00–12:00、14:00–18:00）；所有模型共用一个按已用比例扣除的月池，上表任一参考月量均指全月只用该模型时的理论上限，实际混用须按比例扣减。

**优势**：\$10 Go 就能在一个订阅内切换多款主流模型，且 GLM-5.3 与 K3.1 Pro 额度较上月明显充裕；新增 Teams 适合双人及以上小团队统一账单管理。  
**不足**：Plus 月费是 Go 的 4 倍，但 GLM-5.3、K3.1 Pro、MiMo Flash 与 DeepSeek Flash 月额度只增至 2 倍，同负载单位成本反而是 Go 的 2 倍（仅 M3.1 Flash 为 4 倍对 4 倍）；尚未列入 GLM-5.4。  
**适用人群**：以多模型切换为主的个人开发者，优先从 **\$10 Go** 试起；只有确认 5 小时 20% 或月总量经常不够用时，才为更高上限升级 Plus。

### [3. MiniMax M Plan：49 元低预算高频主力，不再用过期半价预期评估](https://api.dreamfree.space/c/s/cpyqminimax/20261126)

**综合评分**：★★★★★  
**购买状态与门槛**：[M Plan 购买页](https://www.minimax.cn/m-plan) 公开销售 Go / Explore / Build 三档，10 月末结束的首月半价与 Code 不限量活动均已不再作为当前在售权益；老 Token Plan 停止新售，维持自动续费者按原价原权益续期，详细规则见[MiniMax M Plan 介绍](https://codingplan.fyi/platforms/minimax/)。  
**计费方式**：共享相对倍率池（1× / 3× / 12×），文本与声音同时受 5 小时窗口和 7 天周窗口限制，图像与视频受 7 天窗口约束（[M Plan FAQ](https://platform.minimax.cn/docs/m-plan/faq)）。

**核心特点**是**低预算高频日常开发的稳定候选**。三档均包含文本主力模型 **M3.1 Flash**、图像、声音、搜索与多模态理解；Explore 与 Build 额外开放 **H3 视频**能力。订阅 Key 超额后不会自动扣账户余额，但如另行购买一年有效期的积分包（¥30 / 4,489 积分、¥150 / 22,460 积分、¥500 / 74,900 积分），会优先用完套餐内额度再扣积分包。

| 套餐 | 常规连续包月 | 连续包年总价（省 2 月） | 官方相对用量 | 文本/多模态权限 | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Go | ¥49 | ¥490 | 1× | M3.1 Flash + 图像/声音/搜索（无视频） | 无法统一换算 |
| Explore | ¥119 | ¥1,190 | 3× | 增加 H3 视频能力 | 无法统一换算 |
| Build | ¥469 | ¥4,690 | 12× | 最高相对额度 + H3 视频 | 无法统一换算 |

由于官方未公布可直接还原为固定文本 Token 的统一公式，且文本、语音与多模态共享周池，本文不再套用早期社区参数填报精确元/M 单价，统一标为「无法统一换算」。零预算用户可先试用官方 **MiniMax Code Free**（有限可用 M3.1 Flash，不含外部订阅 API Key，具体额度未公开）验证客户端体验后再决定是否订阅 Go。

**优势**：49 元入门月费较低，支持年付省 2 个月，且可单独购买长有效期积分包兜底。  
**不足**：官方未公开绝对 Token 配额，跨模态共享周额度在同时跑音视频任务时会挤占编码容量。  
**适用人群**：月预算控制在 50 元左右、代码生成与修改频率高、适合用 M3.1 Flash 承担日常开发的个人用户。

### [4. Kimi 新会员及 Code：模型与高速权限分化明确，比低价入口更重要](https://api.dreamfree.space/c/s/cpyqkimi/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：[Kimi 购买页](https://www.kimi.com/membership/pricing)公开销售 Go / Plus / Pro / Max / Ultra 五档新会员（默认常先展示年付折合月价，实际按年一次性扣款）。旧 Andante / Moderato / Allegretto / Allegro 老会员停售但维持原价与原权益自动续费。平台细节参考[Kimi Code 介绍](https://codingplan.fyi/platforms/kimi/)。  
**计费方式**：新会员**取消独立周限额**，保留 5 小时滚动窗口与全站会员共享月额度池；老会员仍保留 5 小时、周与月三重限额。开启加油包后，月池耗尽按用量扣费（可设月消费上限）。

**核心特点**是**模型、高速与长上下文权限比 49 元低价门槛更决定购买结果**。需要特别注意页面与帮助中心的差异：早期通用帮助表一度未同步新模型，但[Code 官方模型配置](https://www.kimi.com/code/docs/kimi-code/models.html)与[官方更新记录](https://www.kimi.com/code/docs/en/kimi-code/whats-new.html)已明确 **Kimi K3.1 Pro** 于 2026 年 10 月 23 日全量上线。49 元的 Go 档完全不含 Kimi Code 额度；Plus 起支持 `k3.1-pro`（最高 256K 上下文）与 `k3` 等模型；Pro 起才开放最高 **1M 上下文**及 **`k3.1-pro-highspeed` 高速版**（官方描述输出速度快约 2–3 倍、额度消耗约 2 倍）。此外 Claw 云主机每日约扣月额度 0.6%，其他云服务也会消耗月池（[会员收费介绍](https://www.kimi.com/help/membership/membership-pricing)）。

| 新会员套餐 | 连续包月 | 连续包年总价（折合月价） | Kimi Code 与核心权限 | 额度窗口 | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Go | ¥49 | ¥468（¥39/月） | 无 Kimi Code 额度 | 主站会员月池 | 无法统一换算 |
| Plus | ¥99 | ¥948（¥79/月） | 起步可用 Code、`k3.1-pro`（最高 256K） | 5h 滚动 + 共享月池，无周限 | 无法统一换算 |
| Pro | ¥199 | ¥1,908（¥159/月） | 开放 `k3.1-pro-highspeed` 与最高 1M 上下文 | 5h 滚动 + 共享月池，无周限 | 无法统一换算 |
| Max | ¥699 | ¥6,708（¥559/月） | 更高月池额度 + 高速与 1M | 5h 滚动 + 共享月池，无周限 | 无法统一换算 |
| Ultra | ¥1,399 | ¥13,428（¥1,119/月） | 最高档月池额度 + 高速与 1M | 5h 滚动 + 共享月池，无周限 | 无法统一换算 |

**优势**：无独立周限额适合连续集中攻关；K3.1 Pro 与 1M / 高速权限分档清楚。  
**不足**：49 元 Go 不含 Kimi Code 权益，使用 Kimi Code 至少 99 元起，用高速和 1M 需到 199 元；主站会员功能（含云主机等）共用同一个月池，且官方未提供直接换算元/M 的公开 Token 总量。  
**适用人群**：明确需要 K3.1 Pro 思考能力、1M 上下文或高速响应，且不受周限额打断节奏的开发者。

### [5. 字节·方舟：Coding 与 Agent 两线分看，Flash 11/25 下调至 0.75 且已接入 5.4](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126)

**综合评分**：Coding Plan ★★★★★；Agent Plan ★★★☆☆  
**购买状态与门槛**：Coding Plan 与 [Agent Plan](https://api.dreamfree.space/c/s/cpyqfangzhout/20261126) 均有个人订阅说明，实时可购状态与成交价以控制台为准；文本和向量模型仅限允许的 AI 工具场景。两条线的产品结构对比见[字节·方舟 Coding Plan 介绍](https://codingplan.fyi/platforms/bytedance-ark/)与[字节·方舟 Agent Plan 介绍](https://codingplan.fyi/platforms/bytedance-ark-agent/)。  
**计费方式**：Coding Plan 按模型调用量估算，受 5 小时、周、月三层限制；Agent Plan 按 **AFP 积分**（文本输入输出同系数，缓存不享额外折算）扣减，并受 5 小时、周、日（部分模型与 Harness 日限为月额一半）及月池约束，可自选开启超额后付费。

**核心特点**是**国内多模型汇集，但 Coding 未知量与 Agent 可算 AFP 不能互套**。根据[方舟 Coding 概览](https://docs.volcengine.com/docs/ark/coding-plan-personal-plan-overview?lang=zh)（11 月 25 日更新），支持模型表已列入 **GLM-5.4**，但页面未拆分 Lite 与 Pro 的分档权限；同时旧模型 Kimi K3 已过此前预告的 11 月 25 日 14:00 截止时点（当前支持表仍写“即将下线”，新购不应依赖该模型）。由于官方未公布 Coding 两条档位的精确 Token 上限，本线综合价格标为「无法统一换算」：

| Coding Plan | 常规月价 | 限额窗口 | 已知模型变化（11/25 更新） | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- |
| Lite | ¥40 | 5 小时、周、月调用窗口 | 支持表已含 GLM-5.4、K3.1 Pro、DeepSeek Flash 等（未分档列权限） | 无法统一换算 |
| Pro | ¥200 | 更高 5 小时、周、月调用窗口 | 同上；精确 Token 量未公开 | 无法统一换算 |

**[Agent Plan](https://api.dreamfree.space/c/s/cpyqfangzhout/20261126)** 的变化集中于 11 月 25 日生效的模型折扣（[AFP 抵扣规则](https://docs.volcengine.com/docs/ark/agent-plan-personal-afp-credits-billing-rules?lang=zh)与[指定模型折扣](https://docs.volcengine.com/docs/ark/agent-plan-personal-model-discount?lang=zh)）：**标准 DeepSeek V4.1 Flash** 从 0.875 下调至 **0.75 AFP/万**（至 2027-01-31 23:59:59），此时反而低于 **Economy 档（1.0 AFP/万）**；**GLM-5.4** 活动系数 **3.6 AFP/万**至 **2026-12-07 23:59:59**（常规 4.5）；**Kimi K3.1 Pro** 维持五折 **3.5 AFP/万**至 **2027-01-31**（常规 7）。Large / Max 支持生视频；Small / Medium 不含生视频。首期与周期优惠按控制台实际结算，表中统一使用常规月费。

| Agent Plan | 常规月价 | 月 AFP / 周 / 5 小时 | Flash 1017 活动理论月量（0.75） | GLM-5.4 活动理论月量（3.6） | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Small | ¥40 | 20,000 / 7,000 / 2,000 | 266.7M | 55.6M | Flash 0.15 · 5.4 限时 0.72（常规 0.90） |
| Medium | ¥200 | 100,000 / 35,000 / 10,000 | 1,333.3M | 277.8M | Flash 0.15 · 5.4 限时 0.72（常规 0.90） |
| Large | ¥500 | 250,000 / 87,500 / 25,000 | 3,333.3M | 694.4M | Flash 0.15 · 5.4 限时 0.72（常规 0.90） |
| Max | ¥1,000 | 500,000 / 175,000 / 50,000 | 6,666.7M | 1,388.9M | Flash 0.15 · 5.4 限时 0.72（常规 0.90） |

同池下 K3.1 Pro 五折活动期理论换算为 0.70 元/M（常规 1.40 元/M），Economy Flash 为 0.20 元/M，标准 Flash 长期五折常规系数 1.25 对应 0.25 元/M。需要注意，Agent 的缓存不享折扣，且其他模态与 Harness 会共享并先耗掉月池。

**优势**：国内付款即可用多款一线模型；Agent 线系数公开透明，标准 Flash 活动期内每百万 Token 理论仅 0.15 元且低于 Economy。  
**不足**：Coding 线缺公开 Token 上限和分档明细；Agent 线缓存不打折，且日/周/5 小时多重窗口以及多模态共享很容易挤压文本总量。  
**适用人群**：需要在国内一站切换 GLM-5.4、K3.1 Pro 与 DeepSeek 的个人用户；重文本编程优先考察 Coding 线，需要生图生视频或 Harness 再选 Agent 线。

### [6. 优云智算：请求结构稳定时的补充选择](https://api.dreamfree.space/c/s/cpyqyyzs/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：[官方套餐说明](https://www.compshare.cn/docs/modelverse/package_plan/package)（10 月 27 日更新）列出 Mini 至 Ultra 六档，专属套餐 Key 与按量 Key 分开且购买后不可退款；各档并发与当前可购状态以控制台购买页为准。  
**计费方式**：按次扣减的请求制订阅（5 小时、周、月请求池，不同模型按不同次数扣减）。

**核心特点**是**倍率透明、便于按请求次数精算的补充选择**。各档原生请求窗口与常规月价清晰；由于单次请求的 Token 长度完全取决于用户上下文（短问答与长上下文均扣同一次数），按请求池无法换算为通用的绝对元/M 单价，统一填「无法统一换算」。

| 套餐 | 常规月价 | 5 小时请求上限 | 周请求上限 | 月请求上限 | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Mini | ¥49 | 300 | 750 | 1,900 | 无法统一换算 |
| Lite | ¥99 | 600 | 1,500 | 3,800 | 无法统一换算 |
| Basic | ¥199 | 1,200 | 3,000 | 7,600 | 无法统一换算 |
| Pro | ¥499 | 3,000 | 7,500 | 19,000 | 无法统一换算 |
| Max | ¥799 | 4,800 | 12,000 | 31,000 | 无法统一换算 |
| Ultra | ¥999 | 6,000 | 15,000 | 39,000 | 无法统一换算 |

**优势**：请求数、窗口与扣次规则清楚，不容易因单次长输入被按 Token 瞬时抽干额度。  
**不足**：购买后不可退，短请求或高频小步交互极不划算；高档并发与实时库存须在控制台购买页核实。  
**适用人群**：单轮上下文较长、请求结构稳定，希望把优云当作补充通道且按请求次数做预算的开发者。

### [7. DeepSeek 官方 API：无固定月费弹性主力，11/18 起服务端工具本身免费](https://api.dreamfree.space/c/s/cpyqdeepseek/20261126)

**综合评分**：★★★★★  
**购买状态与门槛**：开放平台直接充值按量开放，无月费门槛，无订阅工具场景限制，支持业务后端与编程工具接入；详细接入信息见[DeepSeek 官方 API 介绍](https://codingplan.fyi/platforms/deepseek-official/)。  
**计费方式**：按实际输入（区分缓存命中与未命中）、输出 Token 计费，工作日（不含中国法定节假日）北京时间 09:00–12:00 与 14:00–18:00 为高峰，其余时段为谷时（价格减半）。

**核心特点**是**缓存与调用入口共同决定真实账单**。根据[官方模型与价格页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)，当前 Flash 对应 **V4.1-Flash-1017**（2,500 并发），Pro 对应 **V4-Pro-0813**（500 并发），旧 Flash 名称已路由至 1017。重点规则变化在于搜索与抓取计费：**自 2026 年 11 月 18 日 12:00 起，模型调用过程中由模型触发的服务端搜索与抓取工具调用本身不再收费**，但工具返回给模型的内容仍按模型输入 Token 费率计费；而独立调用 Search / Fetch API 仍保持 **¥5 / 千次成功请求**。

| 模型与时段 | 未缓存输入（元/M） | 缓存命中输入（元/M） | 输出（元/M） | 基线综合价格（95% 缓存 / 0.5% 输出） |
| --- | --- | --- | --- | --- |
| Flash 1017 谷时 | ¥1.00 | ¥0.02 | ¥4.00 | 约 0.089 元/M |
| Flash 1017 峰时 | ¥2.00 | ¥0.04 | ¥8.00 | 约 0.177 元/M |
| Pro 0813 谷时 | ¥4.50 | ¥0.15 | ¥13.50 | 约 0.433 元/M |
| Pro 0813 峰时 | ¥9.00 | ¥0.30 | ¥27.00 | 约 0.866 元/M |

同一套定价在不同缓存命中率与输出占比下相差超过 10 倍，也是对比按量 API 与订阅折扣模型时最容易产生误判的地方：

| 模型与时段 | 95% 缓存 / 0.5% 输出（元/M） | 50% 缓存 / 5% 输出（元/M） | 无缓存 / 5% 输出（元/M） |
| --- | --- | --- | --- |
| Flash 1017 谷时 | 0.0887 | 0.6845 | 1.1500 |
| Flash 1017 峰时 | 0.1773 | 1.3690 | 2.3000 |
| Pro 0813 谷时 | 0.4332 | 2.8838 | 4.9500 |
| Pro 0813 峰时 | 0.8663 | 5.7675 | 9.9000 |

对比前文方舟 Agent Plan 当前活动的 Flash 1017（总文本 Token 固定 0.15 元/M）：在 95% 输入缓存命中、0.5% 输出的假设负载下，DeepSeek 谷时（0.089 元/M）更便宜；但当缓存命中降到 50%、输出升至 5% 时，DeepSeek 谷时跳升至 0.6845 元/M，而方舟在合规工具场景下的 0.15 元/M 反而占据优势（但受周、日与 5 小时限额及仅限工具用途限制）。

**优势**：无沉没月费、无周池或 5 小时窗口、高并发且允许业务后端部署；服务端工具调用免除单次工具费后降低了 Agent 搜索流程成本。  
**不足**：低缓存或大段生成任务费用增长快；工具返回长网页会直接推高输入 Token 消费。  
**适用人群**：有自建应用后端、批处理、波动调用需求，或者擅长利用缓存与谷时调度的开发者。

### [8. 共绩算力：保留独立按量通道，精确型号与路由以登录广场为准](https://api.dreamfree.space/c/s/cpyqgongji/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：预充值按实际 Token 或调用扣费，无固定月费；精确型号目录、路由与实时费率须登录模型广场核对。  
**计费方式**：按量 API。

**核心特点**是**可作为独立按量备用及分流入口，但公开泛型号价与登录广场精确日期版必须分开读**。[公开价格主页](https://suanli.cn/pricing/)列出了部分无日期版本模型报价（如 DeepSeek V4 Flash 缓存 0.02 / 未缓存 1.00 / 输出 2.00 元/M、DeepSeek V4 Pro 0.02 / 3.00 / 6.00 元/M、GLM-5.2 2.00 / 8.00 / 28.00 元/M、Kimi K3 2.00 / 20.00 / 100.00 元/M），但这张主页不代表登录广场完整型号清单，也不能自动把无日期版本等同于 DeepSeek 1017 或 0813。精确型号目录、路由与实时费率须登录模型广场核对；截至 2026 年 11 月 23 日的目录观察曾收录 13 项型号条目，特定合作渠道折扣有资格门槛，不属于全员公开价，因此综合价格标为「精确型号以控制台为准（无法统一换算）」。

| 公开价格主页参考（非控制台全量目录） | 缓存输入（元/M） | 未缓存输入（元/M） | 输出（元/M） | 综合价格与日期口径 |
| --- | --- | --- | --- | --- |
| DeepSeek V4 Flash（主页未标日期版） | ¥0.02 | ¥1.00 | ¥2.00 | 精确型号以控制台为准（无法统一换算） |
| DeepSeek V4 Pro（主页未标日期版） | ¥0.02 | ¥3.00 | ¥6.00 | 精确型号以控制台为准（无法统一换算） |
| GLM-5.2 / Kimi K3（主页报价） | ¥2.00 / ¥2.00 | ¥8.00 / ¥20.00 | ¥28.00 / ¥100.00 | 精确型号以控制台为准（无法统一换算） |

**优势**：无月费锁死预算，适合在官方之外多备一条按量算力路由。  
**不足**：公开价格页与登录后控制台模型目录不同步，部分渠道优惠有合作门槛，且未确认旧型号下线执行情况。  
**适用人群**：愿意在登录后自行验证精确型号 ID、实测路由和结算费率的按量 API 用户。

### [9. 小米 MiMo：无短窗月池透明可算，注意 ultraspeed 的 10 倍消耗](https://api.dreamfree.space/c/s/cpyqmimo/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：[MiMo Token Plan 个人版文档](https://mimo.mi.com/docs/zh-CN/tokenplan/Token%20Plan/subscription) 公开四档月付与包年方案；同一账号每次仅可生效一个套餐，限用于官方允许的编程工具，不得用作自动脚本或自定义应用后端。  
**计费方式**：[月度 Credits 总池](https://codingplan.fyi/platforms/xiaomi-mimo/)，**无独立 5 小时和周总量限制**；北京时间 00:00–08:00 按 **0.8 倍**扣减，其余时段 1 倍；耗尽停止，需升级或切回普通 API。

**核心特点**是**公式透明、月池适合夜间集中跑任务，但速度档不能当成免费加速**。四档均支持 **V2.6 Pro**（每 Token 缓存 2.5 / 输入 300 / 输出 600 Credits）、**V2.6 Flash**（2 / 100 / 200 Credits）及语音（ASR 3,000 万 Credits/小时，TTS 限时免费）；Pro 与 Max 额外支持 **V2.6 Pro ultraspeed**（25 / 3,000 / 6,000 Credits），其扣点系数恰好是普通 Pro 的 **10 倍**。首次月付享 88 折（每账号一次），连续包年相较包月享 88 折（首购折扣不参与包年，且下表按月付额度计算，不把年付用量当作单月额度）。

下表按 **V2.6 Flash** 展示四档月费与日/夜理论参考量：

| 套餐 | 首次月付（88 折） | 常规月价（年付总价） | 月 Credits | V2.6 Flash 参考量（日 / 夜） | V2.6 Flash 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Lite | ¥34.32 | ¥39（¥408） | 41 亿 | 521.3M / 651.6M | 日约 0.075 · 夜约 0.060 |
| Standard | ¥87.12 | ¥99（¥1,044） | 110 亿 | 1,398.5M / 1,748.1M | 日约 0.071 · 夜约 0.057 |
| Pro | ¥289.52 | ¥329（¥3,468） | 380 亿 | 4,831.2M / 6,039.0M | 日约 0.068 · 夜约 0.054 |
| Max | ¥579.92 | ¥659（¥6,948） | 820 亿 | 10,425.3M / 13,031.6M | 日约 0.063 · 夜约 0.051 |

切换至 **V2.6 Pro** 或 **ultraspeed** 后容量变化极快，以 **Pro 档（¥329 / 月、380 亿 Credits）** 为例对比三档模型系数：

| 模型（以 Pro 档 ¥329 为例） | 缓存 / 输入 / 输出（Credits/Token） | 参考量（日 / 夜） | 综合价格（元/M Tokens） |
| --- | --- | --- | --- |
| V2.6 Flash | 2 / 100 / 200 | 4,831.2M / 6,039.0M | 日约 0.068 · 夜约 0.054 |
| V2.6 Pro | 2.5 / 300 / 600 | 1,873.0M / 2,341.3M | 日约 0.176 · 夜约 0.141 |
| V2.6 Pro ultraspeed | 25 / 3,000 / 6,000 | 187.3M / 234.1M | 日约 1.757 · 夜约 1.405 |

**优势**：无 5 小时和周窗口卡脖子，系数完全公开，低输出、高缓存且配合 0–8 点 0.8 倍时段成本控制出色。  
**不足**：切换到 Pro 尤其是 ultraspeed 后可跑用量呈数量级缩小；严禁用于自动化脚本与自定义应用后端。  
**适用人群**：月内工作节奏不均、需要集中跑代码或测试，并可错峰到夜间执行的纯文本开发者。

### [10. 阿里·百炼：Token Plan 大幅提额且 Pro 降至 312 元，注意 Harness 独立计费](https://api.dreamfree.space/c/s/cpyqbailiant/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：[Token Plan 个人版](https://help.aliyun.com/zh/model-studio/token-plan-personal-overview) 四档开放购买（支持包月/包季/包年，不支持退订与降档，续费不增加当前周期额度）；[Coding Plan Pro](https://api.dreamfree.space/c/s/cpyqbailianc/20261126)（[概述页](https://help.aliyun.com/zh/model-studio/coding-plan)）每日 09:30 限量补货，实时库存以购买页为准（Lite 已停止新购、续费与升级）。  
**计费方式**：[Token Plan](https://codingplan.fyi/platforms/aliyun-bailian/) 按月 Credits 池（无周限额、月额度不结转，有效订阅可买 100 元/2 万 Credits 用量包，最多同时 5 个，1 个月到期）；Coding Plan 按实际模型调用次数扣次。

**核心特点**是**Credits 性价比明显改善，但 Token 兑换比例未公开、不能硬算，且附赠工具独立计费**。11 月 9 日 20:00 起，百炼上调全系四档月 Credits 额度（Lite 至 Standard 分别大涨 73.91%–77.78%），并将 Pro 月费从 ¥499 降至 ¥312（下周期生效，存量当期补齐额度）。新用户（关联账号均未买过个人版）可享 Lite ¥19.5、Essential ¥39.5 首月限时价至 **11 月 30 日 23:59:59（UTC+8）**。每晚 22:00 至次日 08:00 指定 Qwen 3.8 型号四折、指定 DeepSeek 型号五折；原 `qwen4-max-preview` 旧 ID 已路由至 `qwen4-max` 并按正式版扣费。

| Token Plan 档位 | 月费变化（10/26 → 11/09 后） | 月 Credits 变化 | 额度增幅 | 同模型扣减不变时单位成本变化 | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Lite | ¥39 → ¥39（新客限时 ¥19.5） | 11,500 → 20,000 | +73.91% | ¥1.950 / 千 Credits（-42.50%） | 无法统一换算 |
| Essential | ¥79 → ¥79（新客限时 ¥39.5） | 25,500 → 45,000 | +76.47% | ¥1.756 / 千 Credits（-43.33%） | 无法统一换算 |
| Standard | ¥139 → ¥139 | 45,000 → 80,000 | +77.78% | ¥1.737 / 千 Credits（-43.75%） | 无法统一换算 |
| Pro | ¥499 → ¥312 | 180,000 → 200,000 | +11.11% | ¥1.560 / 千 Credits（-43.73%） | 无法统一换算 |

根据[Harness 权益文档](https://help.aliyun.com/zh/model-studio/token-plan-harness-benefits)，**仅 Standard 与 Pro 赠送 AgentStudio 工具月度免费额度**（联网搜索增强版 100 / 500 次、网页解析 1,000 / 5,000 次、图像生成 20 / 50 张），它走**普通百炼 API Key 独立计量**，不消耗订阅 Credits 或用量包，用完后按目录价 **88 折后付费**；而模型自身触发的内置工具仍按订阅 Credits 扣减，不能将所有工具一概视为免费。

单独运营的 **[Coding Plan](https://api.dreamfree.space/c/s/cpyqbailianc/20261126)** 规则如下：

| Coding Plan 产品 | 首月 / 常规月价 | 5 小时 / 周 / 月调用次数 | 供应与综合价格 |
| --- | --- | --- | --- |
| Coding Plan Pro | 新客首月 ¥39.9 / 常规 ¥200 | 6,000 / 45,000 / 90,000 次（5h 滚动） | 每日 09:30 补货，库存以实时结算为准；无法统一换算 |

**优势**：11 月调整后同等 Credits 成本降幅超过 42%，无周限额且夜间部分模型有折扣，Standard/Pro 另附独立免费 Harness 工具额度。  
**不足**：官方未公开统一 Token 兑换公式，不能按「API 价 × 100」假设反推额度；Coding 线供应仍看实时库存。  
**适用人群**：深耕 Qwen 与阿里生态、需要月池灵活调度的个人开发者。

### [11. Codex：工程工作流核心之选，Pro \$100/\$500 翻倍与 6.2 升级须分档看](https://api.dreamfree.space/c/s/cpyqchatgpt/20261126)

**综合评分**：★★★★★  
**购买状态与门槛**：**中国大陆不可用**（[OpenAI 官方支持地区列表](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories)及[不支持地区说明](https://help.openai.com/en/articles/9131992-chatgpt-and-api-services-in-unsupported-countries-and-territories)未列中国大陆；Taiwan 在支持名单内）。在支持地区内具体可用性与支付需看账号及结算页。工作流与规格可查阅[Codex 介绍](https://codingplan.fyi/platforms/codex/)。  
**计费方式**：Work 与 Codex 共享订阅额度（[Pricing 页面](https://learn.chatgpt.com/docs/pricing)与 [重置说明](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex)），API key 会话单独计费；超额可买 credits，符合条件的 Plus/Pro 还可按结账提示付费将正常周额度提前重置（非额外叠加）。根据[共享限额说明](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits)，主 **ChatGPT 与 Codex 的额度合并属于 12 月起生效的未来变化**（仅少量账号提前），不等于全量现状。

**核心特点**是**原生代码库工程协作与精确权限分化**。[Models 文档](https://learn.chatgpt.com/docs/models)已确认 **GPT-6.2 Astra** 与 **GPT-6.2 Sol**（Codex 默认上下文分别为 272K 与 500K，上限均支持配置至 1M）。但不能把“Pro 提额”泛写成全体翻倍：[About ChatGPT Pro tiers](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers) 明确 **Pro \$100 与 Pro \$500 包含的 Work/Codex 额度翻倍**，**Pro \$200 仅较低额度部分追平翻倍**，**Plus 保持不变**；**6.2 Sol Ultrafast** 在 Pro \$200 仅限 Codex 内使用，Pro \$500 可使用 Ultrafast。速度档消耗也大幅拉开：6.2 Astra/Sol **Fast** 为标准 2 倍（旧 6 Astra/6.1 Sol 为 2.5 倍），6.2 **Ultrafast** 包含额度为 6 倍（符合条件的超额 credits 截至 2027-02-28 为 3 倍、3 月 1 日起为 6 倍，均按太平洋时间，具体依套餐与账号资格）。官方未公开订阅固定 Token 配额（仅给本地消息估计区间，如 Plus 每 5 小时本地消息估计为 6.2 Astra 6–50、6.2 Sol 17–180 条，具体随任务变化），不从 API 报价反推固定配额，综合价格统一填「无法统一换算」。

| 套餐 | 常规月费 | 窗口结构 | 模型与速度档差异 | 地区状态与综合价格 |
| --- | --- | --- | --- | --- |
| Free | \$0 | 基础受限 | 桌面 GPT-6 Luna 按账号逐步开放 | 中国大陆不可用 · 无法统一换算 |
| Go | \$8 | 月额度重置 | 桌面 Luna 等，具体开放依账号 | 中国大陆不可用 · 无法统一换算 |
| Plus | \$20 | 5 小时 + 周额度 | 含 6.2 Astra/Sol 常规及 Fast；本轮未提额 | 中国大陆不可用 · 无法统一换算 |
| Pro \$100 | \$100 | 当前无 5h，有周额度 | Work/Codex 包含额度较此前翻倍 | 中国大陆不可用 · 无法统一换算 |
| Pro \$200 | \$200 | 当前无 5h，有周额度 | 仅较低额度翻倍追平；Codex 内可用 6.2 Sol Ultrafast | 中国大陆不可用 · 无法统一换算 |
| Pro \$500 | \$500 | 当前无 5h，有周额度 | 包含额度翻倍；支持 Ultrafast 权限 | 中国大陆不可用 · 无法统一换算 |

**优势**：跨文件修改、终端联动与工程 Agent 能力成熟；Pro 全系无独立 5 小时短窗，适合持续长任务。  
**不足**：中国大陆不可用；高速档倍率高，高强度使用仍会触及周限制；12 月主 ChatGPT 合并可能进一步改变共享消耗节奏。  
**适用人群**：身处官方支持地区、主力执行复杂代码库工程重构且愿意按周节奏与速度档管理成本的开发者。

### [12. Claude Code：已验证 Ultra 取消 5 小时限制，Fable 与赠额边界须分清](https://api.dreamfree.space/c/s/cpyqclaudeup/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：**中国大陆不可用**（[Claude 官方地区列表](https://support.claude.com/en/articles/8461763-where-can-i-access-claude)未列中国大陆），其他支持地区按结算页显示币种与税费支付。详情参见[Claude Code 介绍](https://codingplan.fyi/platforms/claude/)。  
**计费方式**：Claude 与 Claude Code 共享订阅限额，超额需另启 usage credits 按标准 API 价付费（[Plans & pricing](https://claude.com/pricing) 与 [Use Claude Code](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan)）。

**核心特点**是**从“Max 5x/20x 双窗口”正式转向“Max / Ultra 分流短窗”**。当前官方高阶套餐为 **Max（\$100/月）** 与 **Ultra（\$200/月）**（早期帮助搜索缓存曾保留 Max 20x 写法，现以定价页与新版说明为准）：Max 为 Pro 的 5 倍 5 小时与周额度；Ultra 为 Pro 的 10 倍周额度，且**仅通过平台验证的 Ultra 账号取消独立 5 小时限制**（未验证或临时受限账号仍可能保留限制）。需要严格区分 **Fable** 与 **API 赠额**：Pro 使用 Fable 必须另购 usage credits；Max 与 Ultra 内的 Fable 最多消耗周额度的一半。Max 与 Ultra 每月分别赠送 \$100 与 \$200 **API credits**，但这笔赠额[只能走 Console API](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans)，**不能用来支付 Claude、Code 或 Cowork 的超额 usage credits**。

| 套餐 | 常规月费（年付说明） | 5 小时限制 | 周限制与倍率 | Fable 与 API 赠额边界 | 地区状态与综合价格 |
| --- | --- | --- | --- | --- | --- |
| Pro | \$20（年付预收 \$200） | 有 | 基准周额度 | Fable 需另购 usage credits | 中国大陆不可用 · 无法统一换算 |
| Max | \$100（仅月付） | 有（Pro 的 5 倍） | Pro 的 5 倍 | Fable 最多占周池 50%；赠 \$100 API credits（不可抵超额） | 中国大陆不可用 · 无法统一换算 |
| Ultra | \$200（仅月付） | **已验证账号取消** | Pro 的 10 倍 | Fable 最多占周池 50%；赠 \$200 API credits（不可抵超额） | 中国大陆不可用 · 无法统一换算 |

**优势**：代码库理解与重构工作流成熟；Ultra 验证账号免除 5 小时短窗后，长时间连续开发不再每几小时断档。  
**不足**：中国大陆不可用；官方未公布固定 Token 配额，验证资格由平台判定无法事前保证；Max/Ultra 赠额不可转充交互式超额用量。  
**适用人群**：身处官方支持地区、重度依赖 Claude Code 做大型代码库重构且高频触达 5 小时上限的用户（可重点对比 Ultra 与 Codex Pro）。

### [13. Google Antigravity：Gemini 4 原生 Agent 与 Claude 5.5 组合，付费和试用分开算](https://api.dreamfree.space/c/s/cpgoogleai/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：**中国大陆及香港未在支持列表**（[Antigravity FAQ 地区名单](https://antigravity.google/docs/faq/)无 `China` 与 `Hong Kong`，有 `Taiwan`），须年满 18 岁并使用个人 Google 账号；与 Google AI 订阅地区需同时符合。当前美国页可见最高 50% 的 Black Friday 横幅，但具体套餐、首年折扣期与账号资格须登录 Google 账号在结算页核对（[通用条款](https://one.google.com/offer/specialoffer)），本文不承诺具体折后年价。详细分档与双池说明见[Google AI / Gemini / Antigravity 介绍](https://codingplan.fyi/platforms/google-ai/)。  
**计费方式**：绑定个人 Google AI 订阅（Pro / Ultra 超额可另购 AI credits 按 Gemini Enterprise 费率计费，[Plans 文档](https://antigravity.google/docs/plans?hl=en)）。

**核心特点**是**在同一个原生 Agent 工作流里同时提供 Gemini 4 系列与 Claude 5.5，但不同模型档位与试用期权益差异明显**。根据 [Antigravity 定价页](https://antigravity.google/pricing) 与 [Google AI 美国订阅页](https://gemini.google/us/subscriptions/?hl=en)：网页标注的 5x / 20x 属于 Gemini 应用限制倍率，不代表 Claude 模型额度也会同倍放大。**免费个人版**和 **Google AI Plus（\$4.99/月）** 在 Antigravity 属于基础周刷新与周速率限制（并非付费 Pro 编程提额）；付费 **Pro（\$19.99/月）** 与 **Ultra（美国页面列 \$99.99 / \$199.99 月付）** 才享有 5 小时刷新并同时受周限额约束，而设备附带试用或普通免费试用权益并不等同付费 Pro。另外，页面标注将于 **2026 年 11 月 30 日移除**的旧/过渡模型清单包括 **Gemini 3.8 Flash、Claude 4.6、GPT-OSS-120b** 以及挂有同日移除脚注的 **Gemini 4 Argon**（具体移除时刻以当日页面为准）。

| 个人方案（美国常规价） | 常规月费 | 刷新与限额结构 | 主要模型权限（逐项以原页脚注为准） | 地区状态与综合价格 |
| --- | --- | --- | --- | --- |
| 免费个人版 | \$0 | 周刷新与周速率限制 | 基础可用模型（受周限） | 中国大陆及香港未在支持列表 · 无法统一换算 |
| Google AI Pro | \$19.99 | 5 小时刷新 + 周限制（可另购 AI credits） | Gemini 4 Neon / Carbon / Argon / Hydrogen、Claude Sonnet 5.5 / Opus 5.5 等 | 中国大陆及香港未在支持列表 · 无法统一换算 |
| Google AI Ultra 5× | \$99.99（月付） | 5 小时刷新 + 更高周限 | 同系列高阶池（5× 指 Gemini 池口径）；超额可购 AI credits | 中国大陆及香港未在支持列表 · 无法统一换算 |
| Google AI Ultra 20× | \$199.99（月付） | 5 小时刷新 + 最高周限 | 同系列最高池（20× 指 Gemini 池口径）；11/30 脚注涉及 Argon 等移除 | 中国大陆及香港未在支持列表 · 无法统一换算 |

**优势**：\$19.99 即可在一个原生 Agent（含桌面应用、CLI、IDE 扩展与 Python SDK）内调用 Gemini 4 系列与 Claude 5.5；官方支持超额 AI credits 兜底。  
**不足**：中国大陆及香港未在支持列表，账号地区需符合服务范围，支付以结算页为准；Gemini 与 Antigravity 限额分开算且官方无固定 Token 配额，11 月底模型目录面临调整。  
**适用人群**：身处官方支持地区、日常同时依赖 Gemini 4 与 Claude 5.5 原生 Agent 生态的个人开发者。

### [14. Command Code：1 美元客户端体验入门，模型级月额度与短窗须分开看](https://api.dreamfree.space/c/s/cpcommandcode/20261126)

**综合评分**：★★★★☆  
**购买状态与门槛**：公开销售 Go 至 Max 20× 五档个人订阅；[GOAT 文档](https://commandcode.ai/docs/plans/goat)提到全球服务及支持卡、支付宝、微信支付、加密货币等多种充值渠道（实际币种与账号可用性以结算页为准）。产品详情见[Command Code 介绍](https://codingplan.fyi/platforms/command-code/)。  
**计费方式**：月度订阅池（5 小时与 7 天窗口），同一订阅池按各型号对应月上限的比例折算扣减，不可叠加；另购 credits 永不过期且不受订阅窗口约束。

**核心特点**是**低门槛客户端试用与模型级差异极大的订阅池**。在 [Pricing & Limits](https://commandcode.ai/docs/resources/pricing-limits) 与 [Provider API](https://commandcode.ai/docs/provider) 中需要抓紧三条边界：第一，**\$1 的 Go 档仅限 Command Code 客户端使用**，每款支持模型对应 \$6–\$10 单模型月使用价值（\$10 是部分型号上限，如部分 Flash/开放模型，非全部统一 \$10），且**不包含 Provider API 订阅池**（API 只能用免费或另购 credits）；第二，**GOAT（\$10）与 Pro（\$20）同页同时存在不同模型上限**——例如 GLM-5.3 等模型对应 **\$70 / \$80**，而特定 Flash 类模型可高达 **\$100 / \$110**，不能把“最高 \$100/\$110”泛化成全模型额度；第三，Go 档的 5 小时 / 7 天窗口在官方总表与限制表写 **\$2 / \$5**，而 [Go 详情页](https://commandcode.ai/docs/plans/go)正文写 **\$3 / \$6**，官方文档自相矛盾，实际短窗以账号控制台为准。

| 套餐 | 常规月费 | 模型相关月额度（不可叠加） | 5 小时 / 7 天窗口 | 权限与 Provider API 边界 | 综合价格（元/M Tokens） |
| --- | --- | --- | --- | --- | --- |
| Go | \$1 | 每模型 \$6–\$10 使用价值 | 存在短窗与 7 天窗（官方 \$2/\$5 与 \$3/\$6 冲突） | 仅限客户端，不含 Provider API 订阅池 | 无法统一换算 |
| GOAT | \$10 | GLM-5.3 为 \$70，部分模型最高 \$100（共享 14/35 标准化 credits 基线） | 最高 \$20 / \$50（随模型变化） | 开放模型 + 部分闭源模型；含 Provider API | 无法统一换算 |
| Pro | \$20 | GLM-5.3 为 \$80，部分模型最高 \$110（共享 16/40 标准化 credits 基线） | 最高 \$22 / \$55（随模型变化） | 增加 Claude/GPT/Gemini，不含 Opus/Fable | 无法统一换算 |
| Max 10× | \$100 | 标准模型 \$150、premium 模型 \$100 | 标准模型 \$45 / \$90；其他模型按池折算 | 全模型可用，Opus/Fable 走 premium 池 | 无法统一换算 |
| Max 20× | \$200 | 标准模型 \$300、premium 模型 \$200 | 标准模型 \$90 / \$180；其他模型按池折算 | 全模型可用，Opus/Fable 走 premium 池 | 无法统一换算 |

**优势**：\$1 Go 极低门槛体验官方客户端工作流，支付方式覆盖广；GOAT 与 Pro 对部分高性价比模型提供较高单模型参考额度。  
**不足**：不同模型的月限额差距明显，Go 档存在官方短窗文档冲突且不可当作通用 API 订阅；混用高价模型时实际可跑总量会迅速缩水。  
**适用人群**：想花 1 美元低成本体验客户端编程工作流，或打算集中跑固定几款模型且确认好 Provider 边界的开发者。

## 三、额度窗口与实测口径：先看什么限制会先撞顶

![2026年11月主流AI编程套餐额度窗口与口径对照](assets/usage-windows-20261126.png)

*制作与数据整理：[Coding Plan](https://vibecoding.dreamfree.space)。按 2026 年 11 月 26 日各平台官方窗口规则整理；共享池内不同模型、速度档与多模态用量不可相加。图中 Claude 的“Fable 限周池一半”适用于 Max/Ultra，Pro 使用 Fable 需另购 usage credits。*

无完整直接实测或官方固定月 Token 数据的套餐未列入下表。目前仅保留 1 项具有直接 5 小时 Token 测量记录的历史样本，供理解“直接测量”与“官方规则推算”之间的差异（该 8 月样本**不代表**当前 GLM-5.4 或 DeepSeek 1017 的最新实测容量）：

| 平台与套餐 | 模型及样本日期 | 常规月费 | 实测 5 小时 Token 上限 | 官方月 Token 上限 |
| --- | --- | --- | --- | --- |
| [方舟 Coding Lite](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126) | DeepSeek V4 Flash 0731，2026-08-29 历史样本 | ¥40 | 约 40M |  |

日常选型时可以直接按三步判断，比只看宣传月费更接近真实体验：

1. **先查最先撞顶的窗口**。连续几天集中写大项目，优先看没有独立 5 小时短窗的 **Codex Pro**、**已验证 Claude Ultra**，或者没有 5 小时与周限额的 **MiMo**、**百炼 Token Plan**；Kimi 新会员去掉了周限额，但仍受 5 小时和共享月池限制；Antigravity 付费 Pro/Ultra 虽 5 小时刷新，仍被周额度封顶。
2. **再看同一模型的负载敏感性**。高缓存、低输出假设下，DeepSeek Flash 谷时（0.089 元/M）低于方舟 Agent Flash（0.15 元/M）；当输入缓存命中率降到 50%且输出占比升到 5%时，前者升至 0.6845 元/M，约为基线的 7.7 倍，此时合规工具内的订阅套餐或固定 AFP 系数会体现价值。
3. **最后用最低合适档跑一周实际任务**。记录自己真实的 5 小时峰值、输出比例与缓存命中率，确认限制瓶颈到底是短窗不够、周池见底，还是模型能力不达标，再决定升档或拆分成按量分流。

## 四、免费入口与学生方案

下面三个入口适合零预算入门或作补充测试，注意免费额度均有严格使用条件，不替代主力付费订阅（MiniMax Code Free 与 Google Antigravity 免费个人版已在各自小节说明，不重复展开）：

### 1. [GitHub 学生认证（Copilot Student）](https://api.dreamfree.space/c/s/cpyqghstudent/20261126)

跳转官网 ➡️ [GitHub 学生认证入口](https://api.dreamfree.space/c/s/cpyqghstudent/20261126)

- **核心特点**：面向在校学生的 IDE 集成免费编程助手；根据[GitHub Copilot 个人计费文档](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing)，Student 仅支持 Auto 自动模型选择，**不含第三方 Agent**，也**不等同于付费 Pro（\$10/月含 1,500 AI credits）**。
- **免费额度**：通过认证后免费提供无限代码补全（Free 版限每月 2,000 次）及一定量 AI credits，但官方未公布 Student 的具体 AI credits 数值，不再沿用旧版“每月 300 次高级请求”口径；如手动设置超额预算，超额按 \$0.01/Credit 计费。
- **申请方式**：登录 GitHub 账号并提交学生教育身份证明审核。
- **适用场景/人群**：具备有效学生认证、主要在 VS Code 等 IDE 内做代码补全和日常辅助的学习者。

### 2. [NVIDIA NIM](https://api.dreamfree.space/c/s/cpyqnvidia/20261126)

跳转官网 ➡️ [NVIDIA NIM 入口](https://api.dreamfree.space/c/s/cpyqnvidia/20261126)

- **核心特点**：提供标准 OpenAI 兼容格式推理端点（`build.nvidia.com`），适合快速接入各类兼容客户端做原型验证。
- **免费额度**：使用专属 **NVIDIA Endpoints API key**（与 NGC key 不同，[FAQ 说明](https://docs.nvidia.com/ai-workbench/reference/faq/)）可调用免费推理端点；官方页面未公布统一的全局免费 RPM、每日上限或商业许可细则，具体以账号内实际端点限制为准，不采信未经证实的社区限速数字。
- **申请方式**：注册 NVIDIA 账号，在 `build.nvidia.com` 页面生成 Endpoints API key 即可。
- **适用场景/人群**：个人实验项目、多开源模型快速对比测试与学习用途。

### 3. [OpenRouter（免费模型聚合）](https://api.dreamfree.space/c/s/cpyqopenrouter/20261126)

跳转官网 ➡️ [OpenRouter 免费模型入口](https://api.dreamfree.space/c/s/cpyqopenrouter/20261126)

- **核心特点**：统一接口聚合多家开源与预览模型，支持在客户端内按 `:free` 后缀模型自由切换。
- **免费额度**：依据[OpenRouter 免费模型集合](https://openrouter.ai/collections/free-models/)与[Pricing 页面](https://openrouter.ai/pricing)，带 `:free` 后缀变体统一限速 **20 次请求/分钟**；免费账号每日上限 **50 次请求**（含失败请求），历史累计购买满 **\$10 credits**（官方同时注明净入账 \$9 阈值以扣除手续费）后每日免费上限升至 **1,000 次**。其他标价 \$0 模型可能另有提供方限制。
- **申请方式**：注册 OpenRouter 账号创建 API key；提升日限额需完成 \$10 credits 充值（视可用外币支付渠道）。
- **适用场景/人群**：轻度多模型对比测试、低频个人脚本调试及已有外币充值条件的开发者。

## 五、分场景选型建议

| 你的实际需求 | 建议先比较的候选 | 核心取舍与使用边界 |
| --- | --- | --- |
| 预算约 50–70 元/月、日常主力 | [MiniMax Go](https://api.dreamfree.space/c/s/cpyqminimax/20261126)（¥49）、[MiMo Lite](https://api.dreamfree.space/c/s/cpyqmimo/20261126)（¥39）、[方舟 Coding Lite](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126)（¥40）、[OpenCode Go](https://api.dreamfree.space/c/s/cpyqopencode/20261126)（\$10，约 ¥68） | MiniMax 月费低、相对用量分档清楚；MiMo 适合纯文本夜间错峰；OpenCode 稍高一点但多模型灵活；注意 Kimi Go（¥49）不含 Code |
| 集中使用 GLM-5.4 / GLM 旗舰 | [智谱 AI](https://api.dreamfree.space/c/s/cpyqzhipu/20261126)（国内/国际）、[方舟 Coding/Agent](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126) | 智谱原生 5.4 规则透明但旗舰额度偏少；方舟 Coding 已列 5.4、Agent 限时 3.6（至 12/7）；OpenCode 当前 31 模型尚未列入 5.4 |
| 一份订阅切换多款主流模型 | [OpenCode Go](https://api.dreamfree.space/c/s/cpyqopencode/20261126)（\$10）、[方舟 Coding/Agent](https://api.dreamfree.space/c/s/cpyqfangzhou/20261126)、[Command Code](https://api.dreamfree.space/c/s/cpcommandcode/20261126)（GOAT \$10 / Pro \$20） | 关注实际常用的模型池上限（OpenCode Plus 仅部分模型翻 2 倍；Command 各模型 \$70–\$110 不等），Go \$1 限客户端体验 |
| 复杂工程与原生 Agent 工作流 | 国内优先比 [智谱](https://api.dreamfree.space/c/s/cpyqzhipu/20261126)、[Kimi Plus/Pro](https://api.dreamfree.space/c/s/cpyqkimi/20261126)；支持地区比 [Codex](https://api.dreamfree.space/c/s/cpyqchatgpt/20261126)、[Claude Code](https://api.dreamfree.space/c/s/cpyqclaudeup/20261126)、[Antigravity](https://api.dreamfree.space/c/s/cpgoogleai/20261126) | Codex 与 Claude Code **中国大陆不可用**；Antigravity **中国大陆及香港未在支持列表**；先看账号地区与支付条件再试原生工程 |
| 不想卡周窗口、月内集中跑任务 | [MiMo](https://api.dreamfree.space/c/s/cpyqmimo/20261126)、[百炼 Token Plan](https://api.dreamfree.space/c/s/cpyqbailiant/20261126)、[Kimi 新会员](https://api.dreamfree.space/c/s/cpyqkimi/20261126)（Plus 起） | MiMo 与百炼均无独立 5h 与周限额；Kimi 无周限但保留 5h 滚动窗；百炼 Standard/Pro 另附独立计量 Harness，不可当无限用 |
| 业务后端、批处理与波动调用 | [DeepSeek 官方 API](https://api.dreamfree.space/c/s/cpyqdeepseek/20261126)、[共绩算力](https://api.dreamfree.space/c/s/cpyqgongji/20261126) | 按量无月费与工具用途限制；DeepSeek 11/18 起服务端搜索/抓取工具免调用费但返回计 Token；共绩精确型号与报价须登录后核实 |
| 学生与零成本试用 | [GitHub 学生认证](https://api.dreamfree.space/c/s/cpyqghstudent/20261126)、[NVIDIA NIM](https://api.dreamfree.space/c/s/cpyqnvidia/20261126)、[OpenRouter](https://api.dreamfree.space/c/s/cpyqopenrouter/20261126) | 学生版限 Auto 模型不含第三方 Agent；另可在对应平台查看 MiniMax Code Free 与支持地区的 Antigravity 免费个人版 |

如果需要按次计费、上下文长度较稳定且想在主订阅外多配一条请求池通道，可以把[优云智算](https://api.dreamfree.space/c/s/cpyqyyzs/20261126)作为补充方案单独核对登录页并发与扣次倍率。

## 六、本期变化总结与选购取舍

11 月 AI 编程套餐的变化集中在**模型换代、同价提额和短窗松绑**三个方向：智谱加入 GLM-5.4、OpenCode 加载后给 GLM-5.3 与 K3.1 Pro 更高参考上限、百炼 Token Plan 大幅加量并对 Pro 降价、方舟下调标准 Flash 系数、Codex 升至 6.2 且 Claude 已验证 Ultra 取消 5 小时限制，同时 DeepSeek 免除了服务端搜索与抓取的工具调用费。另一方面，新增的 Antigravity 与 Command Code 也提示了一个现实：**原厂多模型 Agent 与低价聚合入口的规则越来越细碎，只盯着月费数字已经无法判断谁更耐用**。

实际下单前，建议把**先试哪类**和**什么时候再升档**拆开决策：

- **先用最低合适档跑一周真实项目**。预算 50 元以内先比较 MiniMax Go（¥49）、MiMo Lite（¥39）；能提高到约 ¥68，可加入 OpenCode Go（\$10）；想在客户端先低成本体验多模型，也可花 \$1 试 Command Code Go；支持地区做复杂工程可直接比较 Codex Plus / Pro、Claude 或 Antigravity Pro。
- **弄清升档到底解决哪条限制再加钱**。在 OpenCode 中，如果日常只跑 GLM-5.3 或 K3.1 Pro 且月总量经常不够，Go Plus 的价值在于更高上限，而不是更低单价；在 Kimi 中，从 Go 升到 Plus 解决的是“有没有 Code”，从 Plus 升到 Pro 解决的是“1M 上下文与高速版”；在 Claude Code 中，Ultra 验证账号解决的是“去掉 5 小时中断”，而不是取消周限制。
- **限时活动当作加分项，不拿临时优惠做年付锁死**。GLM-5.3-Flash 半价、百炼前两档新客半价、方舟 GLM-5.4 活动系数与 Google 黑五提示都有明确截止日或资格门槛；先按常规续费价算账，确认习惯后再决定是否包季或包年。

持续更新的套餐数据与动态变化请访问：[https://vibecoding.dreamfree.space](https://vibecoding.dreamfree.space)。
