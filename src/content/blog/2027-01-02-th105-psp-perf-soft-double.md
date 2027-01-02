---
title: '开发记录：月金符掉帧排查与全角色软双精度处理'
description: '记录帕秋莉月金符掉帧的排查过程：角色 SE 缺失读盘阻塞、GE 渲染调整，以及全 15 角色软双精度重定位清零。'
excerpt: '记录帕秋莉月金符掉帧的排查过程，包括角色 SE 槽位冲突引起的 4 秒读盘阻塞、GE RGB565 显存调整，以及全 15 角色 8713 处软双精度重定位清零。'
pubDate: '2027-01-02 11:30'
categories: ['日志']
tags: ['东方绯想天', 'PSP移植', '性能优化', '踩坑']
toc: true
comment: true
---

返回 [项目记录](/Nis-s-Blog/blog/2027-01-02-th105-psp-overview/)。

---

## 1. 模拟器掉到 15 FPS（SE 缺失读盘阻塞）

- **现象**：帕秋莉月金符「Sunshine Reflector」演出期间帧率掉得很低，模拟器下都能掉到 15 FPS 左右。
- **排查**：拉帧耗时日志发现演出期间有 12 帧 `> 100 ms`。对应 IO 记录是角色 SE 槽位冲突，且没有「文件不存在」缓存，导致 `wave 62` 每次触发都反复调用失败的 `sceIoOpen`。整段累计 392 次失败读盘，阻塞 4,002.87 ms。
- **处理**：修掉槽位冲突并补上缺失负缓存。

| 指标（Headless 512 帧） | 修复前 | 修复后 |
| :--- | :---: | :---: |
| 平均帧率 | `41.38 FPS` | `60.26 FPS` |
| 最差连续 60 帧 | `27.07 FPS` | `59.58 FPS` |
| `> 100 ms` 帧数 | `12` | `0` |

---

## 2. 真机 45.5 FPS 与渲染侧处理

- **真机数据**：PSP-3000 上跑 105 秒 Lunatic 爱丽丝 vs 帕秋莉月金符（`bg14`）：`> 100 ms = 0`，最慢 23 帧 `io_cnt = 0`，`AUDIO ERR = 0`，`FreeHeap = 9,045 KB`；中位 `45.5 FPS`、平均 `46.2 FPS`、最低 1 秒 `35.4 FPS`。
- **剩余耗时**：集中在 `+10 / +160` 环弹帧，`update_us = 28.2–40.5 ms`、`ge_sync_us = 8–12 ms`。
- **渲染与热路径改动**：
  - GE-1：改用硬件 `GU_ALPHA_TEST`、宽图单次 `GU_SPRITES` 提交，去掉无纹理的冗余缓存清空。
  - GE-2：帧缓冲改为 `GU_PSM_5650` + 4×4 Bayer 抖动，释放 `+544 KiB` EDRAM 留给战斗双符卡背景与 HUD 头像。
  - `SetTextureFast()`：战斗世界精灵切换纹理时不再顺带清空 3 个上游 UI 纹理管理器的 24 个缓存句柄，改为批次结束后统一失效一次。
  - 去掉同动作重复的第二次 `bind_live_pat_frame()`；离线单机且未开 `DETHASH` 时跳过 `compute_det_hash()`。

---

## 3. 全 15 角色软双精度清零（8,713 → 0）

- **原因**：PSP 的 Allegrex FPU 只支持 32 位 `float`。上游反编译代码里大量局部运算使用 `double` 或不带 `f` 后缀的小数常量，编译后会生成 `__adddf3` / `__muldf3` / `__extendsfdf2` / `__truncdfsf2` 等软件模拟调用。
- **普查**：扫 `obj_m3/*.o`（401 个目标文件），双精度 `libm` 调用为 0，15 个角色合计有 `8,713` 处软双精度重定位，帕秋莉 `1,082` 处排第一。
- **审计结果**：逐文件检查 15 个角色共 55 个 `.hpp/.cpp`：结构体/类/union `double` 成员字段为 `0`，非内联/虚函数/导出 `double` 签名为 `0`，无需跳过的文件。
- **处理**：不动 `upstream/th105/` 和任何 C++ 源码，在 `tools/th105_port_prep.py` 中增加词法扫描函数 `demote_soft_double()`，跳过 `#include`、`//`、`/* ... */`、字符串/原始字符串/字符字面量及十六进制常量，将局部 `double` 转为 `float`，无后缀浮点字面量补 `f`。先在帕秋莉（`PERF-3`）验证，再推广到全 15 角色（`PERF-3B`）。

```mermaid
flowchart LR
  A["upstream: double / 0.5"] --> B["未处理: __adddf3 / __muldf3 软模拟"]
  A --> C["th105_port_prep.py: float / 0.5f"]
  C --> D["硬件单精度 FPU 指令"]
```

<details>
<summary>全 15 角色重定位对比（8,713 → 0）</summary>

| 角色 | 文件数 | 处理前 | 处理后 |
| :--- | :---: | :---: | :---: |
| Patchouli | 4 | 1,082 | 0 |
| Suika | 4 | 1,062 | 0 |
| Alice | 5 | 1,029 | 0 |
| Komachi | 4 | 960 | 0 |
| Marisa | 3 | 834 | 0 |
| Yuyuko | 4 | 736 | 0 |
| Remilia | 3 | 658 | 0 |
| Reimu | 2 | 427 | 0 |
| Yukari | 5 | 422 | 0 |
| Tenshi | 4 | 342 | 0 |
| Aya | 3 | 313 | 0 |
| Udonge | 4 | 250 | 0 |
| Youmu | 3 | 242 | 0 |
| Sakuya | 4 | 216 | 0 |
| Iku | 3 | 140 | 0 |
| **合计** | **55** | **8,713** | **0** |

</details>

---

## 4. 暂未合入的项：GE 异步双缓冲

原计划把 `sceGuSync(0, 0)` 推迟到下一帧并做 `g_gu_list` / `g_clut_ring` 双缓冲。检查生命周期后发现 3 处约束，先不合入：

1. `stage_tint_pal_` 依赖 `EndScene()` 同步完成后再原地更新（`clut_override_` 直接引用它）。
2. `psp_vram_store_battle_spell_bg()` 共享 2 个 EDRAM 槽，没有双帧世代保护。
3. `g_pre_swap_fn` / OSK 弹窗要求在同步完成之后、`sceGuSwapBuffers()` 之前执行。

另外双缓冲需要额外约 `+576 KiB` 常驻内存。先在真机上测 `8,713 → 0` 的实际帧率再决定是否拆分处理。

---

## 5. 回归验证

- `tools/test_perf3b.py`：在 `ABI_REQUIRE_ELF=1` 下断言全部 15 个角色目标文件软双精度重定位为 `0`，另含 24 项词法边界测试。
- 全量单测 `1,089/1,089` 通过。
- 月金符 3 周期（爱丽丝 vs 帕秋莉）出生帧、`body_peak=[60, 60, 60]`、`sequence_peaks` 及 16:9 / 4:3 截图 SHA-256 与降级前逐字节一致。
- 萃香 vs 小町、幽幽子 vs 魔理沙 `nonfinite=0`，退回标题后均为 `TexMem=532 KB / text_tex_active=0 / audio_err=0`。
