---
title: '在 PSP 上跑 VC8 反编译代码：$a0 错位、拖尾白方块与混合态失步'
description: '盘点《东方绯想天》PSP 原生移植里最离谱的底层 Bug：成员函数误接自由函数导致 $a0 错位白屏、拖尾 push_back 叠成实心白方块、以及混合模式缓存失步。'
excerpt: '明明编译通过了，一发弹幕却整屏炸白，或者紫的拖尾缩成实心白方块。这篇记录了跑 VC8 反编译代码时踩过的四个经典底层陷阱，以及怎么把它们焊死在构建闸门里。'
pubDate: '2027-01-02'
categories: ['日志']
tags: ['东方绯想天', 'PSP移植', '逆向与ABI', '踩坑']
toc: true
comment: true
---

> 本文是《东方绯想天 · PSP-3000 原生移植版》技术专栏的第 2 篇，完整目录见 [项目总览](/Nis-s-Blog/blog/2027-01-02-th105-psp-overview/)。上一篇：[性能优化与 8,713 处软双精度清零](/Nis-s-Blog/blog/2027-01-02-th105-psp-perf-soft-double/)。

---

## 编译通过 ≠ 能正常跑

移植 2008 年 VC8 编译出来的反编译 C++ 代码，最容易让人产生错觉的就是——**「链接过了，应该稳了吧？」**

结果一上模拟器就给你看烟花：帕秋莉和紫发弹幕直接整屏变白，紫的重射击拖尾缩成一个死白小方块，甚至不同角色连着进战还会互相串状态。下面挑四个最经典的「案发现场」。

---

## 陷阱 1：成员函数弱尾跳到自由函数，`$a0` 全盘错位

这是全项目**跨角色出现频率最高的 ABI 事故**。先后在帕秋莉（`PatchouliUpdateMotionView::selector_random_range`）、八云紫（`YukariEntryMotionView::random_range`）和天子（`TenshiSurfaceView::fill_stage_surface_range`）身上抓到同一类问题。

```mermaid
flowchart LR
  C["调用方: obj->random_range(lo, hi)"] --> R["MIPS 寄存器: $a0=this, $a1=lo, $a2=hi"]
  R -->|"错误: 弱别名直接 j 自由函数"| BAD["free_fn(int a, int b): 把 this 指针当成 lo!"]
  BAD --> BOOM["随机范围炸裂 → 超屏四边形 → 整屏白屏"]
  R -->|"正确: void* self 薄桥"| OK["bridge(void* self, int lo, int hi) → free_fn(lo, hi)"]
```

- **症状**：一放特定招式，弹幕缩放值瞬间爆炸，画出一个比屏幕还大几十倍的纯白四边形。
- **根因**：C++ 非静态成员函数会隐式把 `this` 指针塞进第一个参数寄存器 `$a0`。反编译汇编里某些弱别名直接尾跳（`j`）到了**没有接收者**的自由函数，导致自由函数把 `this` 指针地址当成了第一个 `int` 参数，后面所有参数全错位。
- **修复**：在 `psp_battle_bridge.cpp` 给每个这类符号补一层极薄的 `void* self` 桥函数，吞掉 `this` 再转发真正参数。
- **永久防线**：把检查焊进了构建期 **`pm_check.py --audit-abi`**，直接拿 `psp-nm` 扫真实 ELF，高危/次高危未覆盖项必须为 **`0 / 0`**。

---

## 陷阱 2：八云紫重射击拖尾缩成「实心白方块」

在测八云紫重射击（`id=801`，`tailAa003.bmp`）时，拖尾根本没拖开，而是原地堆成一颗刺眼的纯白小方块。

一开始怀疑是 UV 或坐标计算写反了。结果翻到只读上游 `SecondaryAnimationRender.cpp` 的 `update_secondary()`，一眼看傻：

- 读取渲染时，它取队列**头部** `[0..3]`；
- 淘汰旧点时，它从队列**尾部** `pop_back / erase(end)`；
- **但插入新点时，误写成了 `push_back`！**

结果就是 20 层拖尾点全叠在生成原点上，加色混合一路饱和成纯白方块。

- **修复**：遵守上游源码只读原则，在预处理脚本 `tools/th105_port_prep.py` 里将其定向改写为 `push_front`。改完之后拖尾立刻拉成了丝滑长带。

---

## 陷阱 3：`RenderModeManager` 混合模式缓存失步

有时候同一张黑底加色贴图，居然被画成了**实心黑方块 / 白方块**。

原因是绘制路径在 `draw_world_pat_frame()` 里为了图省事，直接调了底层 `SetRenderState(20, 6)` 把混合模式切回普通 Alpha，**但忘了同步更新 `g_render_mode_manager.set_blend_mode(1)`**。

等下一帧 `render_special()` 要画加色特效时：

1. 它调用 `set_blend_mode(2)`；
2. 管理器以为「当前本来就是 2 啊」，**命中缓存直接跳过 GPU 状态切换**；
3. 黑底发光贴图就这么被当成普通不透明贴图拍在了屏幕上。

- **修复**：补齐 3 处同步调用，并在 `tools/test_repo_guards.py` 加了静态守卫——宿主代码里再敢裸调 `SetRenderState(20, ...)` 直接单测报红。

---

## 陷阱 4：编译器优化「好心办坏事」

除了逻辑与 ABI，PSP GCC 15.2.0 的激进优化也会踩到反编译代码的脆弱契约：

- **`-fno-devirtualize -fno-devirtualize-speculatively`**：虚表分发是运行时契约的一部分，不能让编译器去猜并内联成直接调用。
- **`-fno-lifetime-dse`**：保护 `AttackObjectLifetime.cpp` 等对象复用前的清理写入（比如 `pointer_154 = 0`）不被死存储消除偷偷删掉。
- **共享全局符号重复定义**：历史上有过 `stage_surface_heights` 在桥接层与上游层各定义了一份，导致物理碰撞高度读到全零。现在也由 ELF 唯一性守卫直接盯死。

<details>
<summary>展开查看常用 ABI 与构建期防线清单</summary>

- `pm_check.py --audit-abi`：高危 / 次高危弱尾跳 `0 / 0`，7 组共享全局别名唯一性检查。
- `tools/test_repo_guards.py`：拦截裸 `SetRenderState(20)`、重复 `stage_surface_heights`、缺失 `void* self` 薄桥等历史反例。
- 关键编译标志：`-fno-devirtualize`、`-fno-devirtualize-speculatively`、`-fno-lifetime-dse`。

</details>

下一篇聊聊折磨耳朵最久的坑：[为什么受击音效发「扎」、保存会「喳喳」响？PSP 音频与同步 IO 排雷](/Nis-s-Blog/blog/2027-01-02-th105-psp-audio-and-save-io/)。
