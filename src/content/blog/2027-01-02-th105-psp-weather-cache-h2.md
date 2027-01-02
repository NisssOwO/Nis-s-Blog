---
title: '开发记录：天气纹理缓存的 H2 混合淘汰策略'
description: '记录 PSP-3000 4 MiB 天气纹理预算下，针对循环动画抖动设计的 H2 混合淘汰策略、分配前准入与实测数据。'
excerpt: '记录 PSP-3000 4 MiB 天气纹理预算下，针对循环动画抖动设计的 H2 混合淘汰策略、两阶段提交安全加固与 B/C/D/E/F/G/H/I/J 实测对照数据。'
pubDate: '2027-01-02 14:20'
categories: ['日志']
tags: ['东方绯想天', 'PSP移植', '缓存算法', '性能优化']
toc: true
comment: true
---

返回 [项目记录](/Nis-s-Blog/blog/2027-01-02-th105-psp-overview/)。

---

## 1. 问题背景：4 MiB 预算下的循环扫描抖动

- 天气特效 bank（`data/weather/effect`）的纹理驻留上限为 `4 MiB`。
- 部分长序列天气动画的工作集略大于缓存容量，使用纯 LRU 会陷入循环扫描抖动：刚逐出最老的纹理，下一帧马上又要重新加载。实测中，场景 B/C 运行期重载 `306` 次（`40.4 MB`），场景 E 重载 `833` 次（`109.1 MB`）。
- 如果全局直接换成纯 MRU，天气切换频繁的场景 D 又会明显退化（LRU `72` 次，纯 MRU 升至 `161` 次）。

---

## 2. H2 策略核心设计

H2 仅作用于 `data/weather/effect`，角色、通用特效等其余 bank 继续维持 LRU。

- **状态开销**：只在 `PspPatBank` 中增加 `weather_hybrid_` 和 `last_evicted_index_`。PSP 目标编译器实测结构体增量 `4 B`，5 个并发实例共 `20 B`，加静态符号载荷 `13 B`，合计约 `33 B`（不含对齐与分配器元数据），无逐纹理额外分配。
- **触发机制**：在 `get_texture()` 入口锁定 `hybrid_trigger = weather_hybrid_ && tex_idx == last_evicted_index_`。刚被逐出的纹理立刻再次 miss，说明当前进入循环扫描抖动；本次请求的整轮逐出都沿用这个决策，中途不重算。
- **序列号保护窗口（`pat_candidate_age`）**：用 `delta = uint32_t(now - last)` 判断年龄，仅 `3 <= delta < 0x80000000u` 可逐出。当前帧和近两帧（`delta <= 2`，避免踢掉 GE 仍在引用的纹理）、未来预热以及半周期歧义边界都受保护。
- **统一全序比较（`pat_candidate_before`）**：预检和实际逐出共用同一个比较函数。未触发时按 LRU（大 `age` 优先）；触发 `prefer_age5` 时优先在 `age >= 5` 的候选中按 MRU（小 `age` 优先）逐出，若没有 `age >= 5` 的候选则回退到合法 LRU；同年龄按最小索引决胜。

```cpp
static bool pat_candidate_age(uint32_t now, uint32_t last, uint32_t *age) {
    const uint32_t delta = now - last;
    if (delta >= 0x80000000u || delta <= 2u) return false;
    *age = delta;
    return true;
}

static bool pat_candidate_before(uint32_t a, int ai, uint32_t b, int bi,
                                 bool use_mru, bool prefer_age5) {
    if (prefer_age5 && ((a >= 5u) != (b >= 5u))) return a >= 5u;
    const bool mru = prefer_age5 ? a >= 5u : use_mru;
    if (a != b) return mru ? a < b : a > b;
    return ai < bi;
}
```

```mermaid
flowchart TD
  A["天气纹理 miss"] --> B{"tex_idx == last_evicted_index_ ?"}
  B -- 否 --> C["普通 LRU：选 age 最大（同龄取小索引）"]
  B -- 是 --> D{"是否存在 age >= 5 候选 ?"}
  D -- 是 --> E["MRU：在 age >= 5 中选 age 最小"]
  D -- 否 --> C
  C --> F["过滤：仅允许 3 <= delta < 2^31"]
  E --> F
```

---

## 3. 实测对照数据

以下为 `PPSSPPHeadless` 下 `LRU → H2` 逐请求序列完全一致的对照结果。

### 核心 4 场景（B / C / D / E）

| 场景 | 重载次数（LRU → H2） | 重载字节（LRU → H2） |
| :--- | :---: | :---: |
| B | `306 → 11` | `40,431,168 → 1,453,408 B` |
| C | `306 → 11` | `40,431,168 → 1,453,408 B` |
| D | `72 → 38` | `9,202,944 → 4,710,592 B` |
| E | `833 → 37` | `109,145,120 → 4,888,736 B` |

同期场景 D 使用纯 MRU 为 `161` 次重载，H2 压到了 `38` 次。

### 扩展压力场景（F / G / H / I / J）

| 场景 | 阵容 / 舞台 | 重载次数（LRU → H2） | 重载字节（LRU → H2） | 加载耗时（μs） |
| :--- | :--- | :---: | :---: | :---: |
| F | 灵梦/魔理沙 `bg01` | `180 → 57` | `24.0 MB → 8.06 MB` | `292,963 → 122,742` |
| G | 爱丽丝/萃香 `bg02` | `191 → 84` | `25.5 MB → 11.36 MB` | `300,936 → 148,482` |
| H | 帕秋莉/帕秋莉 `bg00`（持续天气 8） | `0 → 0` | `0 → 0` | `19,304 → 19,299` |
| I | 帕秋莉/帕秋莉 `bg00` | `247 → 108` | `33.1 MB → 14.99 MB` | `367,622 → 179,126` |
| J | 帕秋莉/帕秋莉 `bg05` | `325 → 13` | `42.9 MB → 1.72 MB` | `464,422 → 18,815` |

场景 H 的 950 帧持续天气 8 中，5 张 `263,200 B` 的天气 8 纹理零逐出。

### 局限记录

在带权随机热点的合成反例中，LRU 为 `261` 次重载，H2 为 `280` 次。H2 针对的是循环动画扫描抖动，并不是对所有随机访问分布都最优。

---

## 4. 缓存安全加固与止损（R3A3 单元 1）

- **同源 VFS 分配前准入**：包路径复用已挂载索引的 `data_size`，松散文件复用已打开 `fd` 的 seek 长度。在分配 raw 和 `PspTexture` 之前调用无副作用 `capacity_preflight()`，与实际逐出共用同一份 `pat_candidate_before()` 全序。
- **两阶段提交与过期计划防护**：资源解析完成后重新核对 `PatCapacityPlan` 与 `bank_generation_`；`commit_eviction()` 先无副作用验证完整逐出序列（不限于 64 项上限），确认无误后再执行真实释放。单图超限、容量不足、过期计划与不变量故障分开计数，全量回归均为 `0`。
- **止损边界**：实测常规内存余量在 `12–19 MiB`，继续做高耦合的底层分配拦截收益低于风险，因此取消了 `R3A3 单元 2`（`--wrap=sceKernelAllocPartitionMemory` / newlib 锁 / `sbrk` 尾区 guard）和 GE 逐纹理 epoch 改造。

---

## 5. 验证摘要

- **视觉对照**：B / D / E 同逻辑帧 16:9 与 4:3 下，`LRU` 与 `H2` 截图零像素差。
- **生命周期**：8 项天气生命周期用例全部归零平衡，无泄漏、无缺失。
- **回归测试**：全量主机单测全绿（含 H2 触发/回退、tick 回绕、保护窗口和分配前准入用例）。
