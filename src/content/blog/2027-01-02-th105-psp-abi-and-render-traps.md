---
title: '开发记录：VC8 反编译代码的 ABI 与渲染问题'
description: '记录在 PSP MIPS 上运行 VC8 反编译代码遇到的几个底层问题：成员函数弱尾跳、拖尾队列方向错误、混合模式缓存失步与编译选项。'
excerpt: '记录在 PSP MIPS 上运行 VC8 反编译代码遇到的底层问题：成员函数弱尾跳导致 $a0 错位、拖尾 push_back 叠成白方块、混合模式缓存失步以及编译选项约束。'
pubDate: '2027-01-02 11:31'
categories: ['日志']
tags: ['东方绯想天', 'PSP移植', '逆向与ABI', '踩坑']
toc: true
comment: true
---

返回 [项目记录](/Nis-s-Blog/blog/2027-01-02-th105-psp-overview/)。

---

## 1. 成员函数弱尾跳到自由函数（`$a0` 错位）

- **现象**：帕秋莉、八云紫、天子在特定招式下出现弹幕缩放异常，生成远超屏幕的四边形，画面表现为白屏。
- **原因**：非静态成员函数在 MIPS 调用约定中把 `this` 放进 `$a0`。反编译生成的弱别名直接尾跳到无接收者的自由函数后，自由函数把 `this` 地址当成第一个参数读取，后续参数全部错位。已知实例包括 `PatchouliUpdateMotionView::selector_random_range`、`YukariEntryMotionView::random_range`、`TenshiSurfaceView::fill_stage_surface_range`。

```mermaid
flowchart LR
  A["成员调用: $a0=this, $a1=lo, $a2=hi"] --> B["弱尾跳自由函数: 参数错位"]
  A --> C["void* self 薄桥: 忽略 this 后转发 lo, hi"]
```

- **处理**：在 `psp_battle_bridge.cpp` 中为对应符号补 `void* self` 薄桥。
- **检查**：`pm_check.py --audit-abi` 扫描真实 ELF，要求高危/次高危未覆盖项保持 `0 / 0`。

---

## 2. 八云紫重射击拖尾变成白方块

- **现象**：紫重射击（`id=801`，`tailAa003.bmp`）拖尾没有展开，在生成原点叠成一个纯白小方块。
- **原因**：只读上游 `SecondaryAnimationRender.cpp` 的 `update_secondary()` 读取队列头部 `[0..3]`、从尾部 `pop_back / erase(end)` 淘汰旧点，但插入新点时写成了 `push_back`，导致 20 层拖尾全部叠在同一位置，加色混合饱和发白。
- **处理**：保持 `upstream/th105/` 不变，在 `tools/th105_port_prep.py` 中将其改写为 `push_front`。

---

## 3. `RenderModeManager` 混合模式缓存失步

- **现象**：黑底加色贴图偶发被画成实心黑/白方块。
- **原因**：部分路径直接调用 `SetRenderState(20, 6)` 恢复普通混合，没有同步调用 `g_render_mode_manager.set_blend_mode(1)`。后续 `render_special()` 调用 `set_blend_mode(2)` 时命中管理器缓存，跳过实际 GPU 切换。
- **处理**：补齐 3 处同步调用，并在 `tools/test_repo_guards.py` 增加静态检查，禁止宿主代码裸调 `SetRenderState(20, ...)`。

---

## 4. 编译选项与符号唯一性约束

- **`-fno-devirtualize -fno-devirtualize-speculatively`**：保留虚表分发行为。
- **`-fno-lifetime-dse`**：保护 `AttackObjectLifetime.cpp` 等对象复用前的清零写入（如 `pointer_154 = 0`）不被删除。
- **全局符号唯一性**：历史上 `stage_surface_heights` 曾在桥接层与上游层重复定义，导致碰撞高度读到全零；现由 ELF 唯一性测试固定检查。
