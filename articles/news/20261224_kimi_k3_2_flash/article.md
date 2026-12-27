# Kimi K3.2 Flash 发布：AA 指数追平 K3.1 Pro，每任务输出却是 3.42 倍，国内预告价与切档怎么选？

**更新日期 2026.12.24**

> **文章要点**
>
> - Kimi 首款 Flash 模型 K3.2 Flash 支持 1M（100 万）token 上下文与文字、图片、视频输入（文本输出），已上线官网、App、Kimi Work 和 Kimi Code（Plus 及以上）；API 与模型权重均为后续计划。
> - AA v5.1 综合指数与 K3.1 Pro 同为 43 分，代码与物理分项更高，但每任务输出约 3.42 倍；官方仍建议 Pro 统筹难题、Flash 并行检索与测试。
> - 国内 API 预告普通输入 2 元、输出 8 元、缓存命中 0.04 元 / 百万 token（不含适用税费，预计未来几周上线）；日常用 Kimi Code 建议先选 Low 或 High。

Kimi 推出首款 Flash 模型 **Kimi K3.2 Flash**，支持 **1M（100 万）token** 上下文，可接收文字、图片和视频输入并输出文本，现已在官网、App、Kimi Work 与 Kimi Code 开放使用（[Kimi 技术博客](https://www.kimi.com/en/blog/kimi-k3-2-flash)），API 与模型权重则安排在后续计划中。

从 [Artificial Analysis（AA）12 月 21 日评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)来看，K3.2 Flash 的综合指数追平了 K3.1 Pro，代码和物理分项得分更高，但每任务输出量达到 K3.1 Pro 的约 **3.42 倍**。打算在日常编程和知识工作里切换这款模型，得先分清同分与同档的区别，再看清国内 API 预告价、会员共享额度和 Kimi Code 的切档边界。

## 一、同为 43 分，为何不能把 Flash 和 K3.1 Pro 当成同一档？

在 [AA 12 月 21 日发布的评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)中，Kimi K3.2 Flash 的 **AA v5.1 综合指数**为 **43**，与 Kimi K3.1 Pro 和 MiniMax M4 (max) 持平，高于 DeepSeek V4.1 Flash 1214 (max) 的 38 分。

| 模型（标注版本与 AA 档位） | AA v5.1 综合指数 | 每任务输出 |
| --- | ---: | ---: |
| Kimi K3.2 Flash（AA 正文未标档位） | 43 | 277K token |
| Kimi K3.1 Pro | 43 | 81K token |
| MiniMax M4 (max) | 43 | 该文未列 |
| DeepSeek V4.1 Flash 1214 (max) | 38 | 该文未列 |

数据来源：[Artificial Analysis 12 月 21 日评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)。表中保留各模型在评测中的版本与档位标注；MiniMax M4 (max) 与 DeepSeek V4.1 Flash 1214 (max) 的每任务输出在该篇评测正文中未列出。

同为 43 分，两款 Kimi 模型的输出体量差出一大截：**K3.2 Flash 每任务输出 277K token，K3.1 Pro 为 81K token，前者约为后者的 3.42 倍**（277 / 81 ≈ 3.42）。看这组数字时，有三个口径边界必须分开：

- **不能把 3.42 倍输出归因于 Max 档**：AA 评测正文并未标明 K3.2 Flash 测试时使用的是哪一个思考档位，因此无法断定高输出是开启 Max 档造成的。
- **无法据此统一换算总费用**：评测没有披露两款模型的输入 token 量和缓存构成，缺少统一分母，既不能用输出量直接推算整套评测账单，也不能把评测输出量等同于真实工程成本或实际等待耗时。
- **同分不等于同档位**：综合指数持平只说明跨任务加权得分一致，并不代表两款模型在响应长度、思考习惯和适用边界上可以直接互换。

## 二、拆开代码、物理与知识工作：Flash 强在哪，边界在哪？

把 [AA 12 月 21 日评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)里已公开的分项拆开，K3.2 Flash 在代码、物理和知识工作三类任务上都给出了明确参照：

| 评测项 | 考察方向 | Kimi K3.2 Flash | 对照模型成绩 |
| --- | --- | ---: | --- |
| FrontierCode-AA 2.0 | 代码任务 | 30% | Kimi K3.1 Pro：25% |
| FrontierPhysics | 物理难题 | 10% | Kimi K3.1 Pro：5% |
| AA-Briefcase | 智能体知识工作（agentic knowledge work） | 1747 Elo | GPT-6.3 Astra：1750 Elo |

数据来源：[Artificial Analysis 12 月 21 日评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)。

### 代码与物理分项领先，但官方仍坚持 Pro 与 Flash 分工

在 FrontierCode-AA 2.0 代码评测中，K3.2 Flash 以 **30%** 高于 K3.1 Pro 的 **25%**；在 FrontierPhysics 物理评测中，K3.2 Flash 为 **10%**，同样高于 K3.1 Pro 的 **5%**。加上 1M 上下文以及文字、图片、视频输入能力，Flash 在读取大型代码库、结合界面截图或录屏片段定位问题时已经具备基础输入条件。

即便如此，[Kimi 技术博客](https://www.kimi.com/en/blog/kimi-k3-2-flash)并没有把 Flash 包装成 Pro 的全面替代品。官方仍建议**把复杂难题交给 K3.1 Pro**，推荐的协作模式是 **Pro 负责统筹规划，Flash 负责并行检索代码与执行测试**。把高并发、多轮查文件和跑单测这类高频子任务交给 Flash，复杂决策留给 Pro，比一刀切全部换掉更稳妥。

### 知识工作单项接近 GPT-6.3 Astra，边界限于该项

在智能体知识工作评测 **AA-Briefcase** 中，K3.2 Flash 拿到 **1747 Elo**，与 **GPT-6.3 Astra 的 1750 Elo** 仅差 3 分（[AA 12 月 21 日评测](https://artificialanalysis.ai/articles/kimi-k3-2-flash)）。这项成绩说明 Flash 在多步骤资料整理与知识类代理任务上表现亮眼，但结论只适用于 AA-Briefcase 这一单项，不能外推为整体能力或其他任务同样接近 GPT-6.3 Astra。

### 两处使用限制需要提前约束

[Kimi 技术博客](https://www.kimi.com/en/blog/kimi-k3-2-flash)也直接指出了 Flash 在实际使用中的两类短板：

- **回答容易偏啰嗦**：默认风格倾向于展开说明，需要精简输出时，最好在提示词中明确指定长度和格式。
- **在代码仓库中可能越界探索目录**：模型自主检索时可能跳出目标路径翻看无关目录，执行前应写明允许处理的范围，并配合权限隔离使用。

## 三、国内 API 预告价怎么算？先看清上线节奏和计费口径

按[官方技术博客](https://www.kimi.com/en/blog/kimi-k3-2-flash)和[国内价格指南](https://www.kimi.com/resources/kimi-k3-2-flash-pricing)，**Kimi K3.2 Flash 的 API 与模型权重目前都属于后续计划**。国内价格指南明确标注 API **预计未来几周上线**，现阶段尚未正式开放，也没有公布确定日期。

以下为[国内价格指南](https://www.kimi.com/resources/kimi-k3-2-flash-pricing)公布的人民币预告费率，单位均为 **元 / 百万 token（不含适用税费）**：

| 计费项 | 国内预告单价（元 / 百万 token） | 口径说明 |
| --- | ---: | --- |
| 普通输入 | 2 | 未命中缓存的输入 |
| 输出 | 8 | 模型生成的文本输出 |
| 缓存命中 | 0.04 | 为普通输入单价的 2% |
| 缓存写入（5 分钟） | 2 | 短周期上下文缓存写入 |
| 缓存写入（1 小时） | 4 | 长周期上下文缓存写入 |

数据来源：[国内价格指南](https://www.kimi.com/resources/kimi-k3-2-flash-pricing)。以上为国内站人民币预告费率，不含适用税费。

假设一次请求包含 **10 万普通输入 + 1 万输出**，且**不使用缓存**（不含适用税费），按预告单价折算：

`(100,000 × 2 + 10,000 × 8) / 1,000,000 = 0.28 元`（输入 0.20 元，输出 0.08 元）。

从价格结构看，缓存命中单价只有普通输入的 **2%**（0.04 元 / 百万 token），在反复读取同一项目上下文的多轮对话或代理循环里，命中率高低会直接拉开成本差距；如果会话间隔超过 5 分钟、改用 1 小时缓存写入，写入单价会从 2 元升至 4 元，需要结合调用频率取舍。

这组 **0.28 元只是无缓存假设算例**，不代表真实工程任务的完整账单。实际接入后，总费用还会受多轮输入累计、缓存命中比例以及模型实际输出长度影响；同样不能把 AA 评测中的 277K 输出量或这份预告单价，直接换算成会员订阅额度、真实工程花费或实跑耗时。

## 四、会员与 Kimi Code 怎么用、怎么切档？

现阶段已经可以直接用上 K3.2 Flash 的产品入口有四个：**Kimi 官网、App、Kimi Work 和 Kimi Code**（[Kimi 技术博客](https://www.kimi.com/en/blog/kimi-k3-2-flash)）。按[国内价格指南](https://www.kimi.com/resources/kimi-k3-2-flash-pricing)，**Kimi Code 面向 Plus 及以上会员开放**，在会话中输入 `/model` 即可切换。想先对比平台会员与权益差异，可以查看 [Kimi 会员与 Kimi Code](https://codingplan.fyi/platforms/kimi/)。

按[会员更新规则](https://www.kimi.com/help/membership/membership-update-rules)，三个入口的额度与计费规则相互独立：

- **会员对话**：按**实际 token 消耗**扣减共享额度。Flash 容易写得偏长，不限制输出格式或高强度拉长思考时，同样会明显消耗共享额度。
- **Kimi Code**：用量限制与月度额度**分开计算**。
- **按量 API**：未来上线后独立计费，与会员及 Kimi Code 额度互不占用。

按具体任务区分，切档和分工如下：

- **做日常问答、常规改代码、整理文档**：在 Kimi Code 里用 `/model` 切到 K3.2 Flash，默认选 **Low 或 High**；对输出精简度有要求时，直接在提示词里写清字数和格式。
- **做并行代码检索、批量跑测试**：适合交给 K3.2 Flash 配合 1M 上下文执行，但要明确写出允许操作的目录范围，并做好权限隔离，防止越界翻查无关路径。
- **处理高难度架构设计、复杂排障与全局统筹**：优先用 **K3.1 Pro**，或按官方推荐拆分职责——Pro 负责定方案和统筹，Flash 负责并行查代码和跑测试。
- **遇到简单或中等任务，先别默认开 Max**：官方提示 **Max 档容易“想太多”**，容易拉长输出并推高共享额度消耗；只有 Low 和 High 解不开时再临时切到 Max。
- **打算走自动化 API 或等权重发布后自行部署**：现阶段先在官网或 Kimi Code 摸底提示词和输出习惯，等未来几周国内 API 开放及权重发布后，再拿自己的真实仓库测缓存命中率与实际费用。

## 五、总结

Kimi K3.2 Flash 把 1M 上下文、文字/图片/视频多模态输入，以及追平 K3.1 Pro 的 AA v5.1 综合指数（43 分）带到了首款 Flash 型号上。代码（30% 对 25%）、物理（10% 对 5%）和智能体知识工作（1747 Elo）都有明确亮点，国内 API 预告单价（普通输入 2 元、输出 8 元、缓存命中 0.04 元 / 百万 token）也明显面向高频与长上下文复用场景。

但它不是 K3.1 Pro 的简单替代品。AA 评测中每任务输出达到 K3.1 Pro 的约 3.42 倍，官方同样强调复杂难题仍应交由 Pro 处理，且输出偏啰嗦、目录越界探索与 Max 档过度思考都需要靠提示词、档位选择和权限隔离来控制。对当前用户而言，Plus 及以上会员可以直接在 Kimi Code 用 `/model` 切到 Flash，日常开 **Low 或 High** 承接检索、测试和文档工作流，把难题与统筹留给 **K3.1 Pro**；需要按量 API 或希望自行部署权重的开发者，等未来几周正式上线后再按真实缓存和输出比例核算成本。

产品与订阅入口：[Kimi / Kimi Code](https://api.dreamfree.space/c/s/cpyqkimi/20261224_kimi_k3_2_flash)。
