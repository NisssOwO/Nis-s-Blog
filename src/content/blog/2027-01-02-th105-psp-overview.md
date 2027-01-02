---
title: '东方绯想天 PSP-3000 原生移植：项目记录'
description: '记录把《东方绯想天》原生编译到 PSP-3000 的当前进度、整体结构与问题排查目录。'
excerpt: '记录把《东方绯想天》原生编译到 PSP-3000 的当前进度、整体结构，以及按模块整理的开发与踩坑记录。'
pubDate: '2027-01-02 13:52'
categories: ['项目']
tags: ['东方绯想天', 'PSP移植', '项目总览']
sticky: true
toc: true
comment: true
---

## 基本情况

把 2008 年的 PC 游戏《东方绯想天》（Touhou 10.5 SWR）的上游反编译代码，用 **MIPS GCC 15.2.0** 交叉编译成 PSP 原生 `EBOOT.PBP`（以及给 PPSSPP 用的 `.iso`），直接跑在 PSP-3000 的 333MHz MIPS32 CPU、32MB 可用内存和 2MB EDRAM 上，不走模拟器。

---

## 构建与运行结构

```mermaid
flowchart LR
  A["upstream/th105 (只读)"] --> B["th105_port_prep.py"]
  B --> C["MIPS GCC 15.2.0 (394 单元)"]
  D["th105_psp (GE / 音频 / 存档 / 联机)"] --> C
  C --> E["ABI / 软双精度 / div64 检查"]
  E --> F["EBOOT.PBP / .iso"]
```

- **上游源码**：`upstream/th105/` 保持只读；容器布局对齐、全局地址映射和软双精度降级都在 `tools/th105_port_prep.py` 预处理阶段完成。
- **渲染**：`psp_d3d9_gu` 把 D3D9 2D 绘制转成 PSP GE 指令（`GU_SPRITES`、`GU_PSM_5650` + 4×4 Bayer 抖动、`GU_ALPHA_TEST`、CLUT 环缓冲）。
- **音频**：`psp_audio_dsound` 用 `stb_vorbis` 流式解 44.1kHz OGG + `.sfl` 循环，配 16 路固定点 `.cv3` 混音和 32 位软限幅，线程稳态优先级 `0x18`。
- **联机**：`INetTransport` 抽象 + Input-Delay 锁步，支持局域网 UDP 和 Ad-Hoc（端口 `10810/10811`）。
- **验证**：1,096 项主机单测、真实 ELF ABI 检查、12,162 项资源包校验，加双 `PPSSPPHeadless` 回归。

---

## 当前进度（2027-01-02）

| 模块 | 状态 | 说明 |
| :--- | :---: | :--- |
| 15 名角色 | 已完成 | 全员实机通过，软双精度重定位 `8,713 → 0` |
| Story / Arcade / VS / Practice | 已完成 | 含 OP / ED / StaffRoll、剧情快进、续关与结算 |
| Result / 单符卡练习 | 已完成 | TLV-9 战绩保存、全符卡解锁开关、L/R 切卡组 |
| Replay 录像 | 已完成 | 支持 VS COM / VS 2P（v1）及 Story 单关确定性录制与回放（v2，`ISS-23`） |
| Music Room | 已完成 | 主菜单独立入口，选舞台支持 20 首战斗 BGM 切换 |
| 跨端联机（VS NETWORK） | 已完成 | UDP + Ad-Hoc，锁步 v2，`T5NB` 信标房间列表，复用 `menuback.dat` 原版化界面 |
| 中文字库与 UI | 已完成 | 雅黑 PBF4 五向描边、21 条索尼按键贴图、开机声明页 `v1.1` |
| 构建与测试 | 通过 | 394/394 编译、ABI 0/0、12,162 包校验、1,096/1,096 单测 |

---

## 记录目录

1. [开发记录：月金符掉帧排查与全角色软双精度处理](/Nis-s-Blog/blog/2027-01-02-th105-psp-perf-soft-double/)
2. [开发记录：天气纹理缓存的 H2 混合淘汰策略](/Nis-s-Blog/blog/2027-01-02-th105-psp-weather-cache-h2/)
3. [开发记录：VC8 反编译代码的 ABI 与渲染问题](/Nis-s-Blog/blog/2027-01-02-th105-psp-abi-and-render-traps/)
4. [开发记录：音频杂音、线程优先级与存档写盘卡顿](/Nis-s-Blog/blog/2027-01-02-th105-psp-audio-and-save-io/)
5. [开发记录：跨端联机与转向 Ad-Hoc 的过程](/Nis-s-Blog/blog/2027-01-02-th105-psp-netplay-adhoc/)
6. [开发记录：480×272 中文字库、舞台与 UI 适配](/Nis-s-Blog/blog/2027-01-02-th105-psp-ui-font-visuals/)

---

## 后续待办

- 在 PSP-3000 真机上复测最近几批优化（含最新 `v1.1` ISO / EBOOT），并做休眠唤醒与封版检查
- `ISS-08 Part 2` 硬件 Stencil 裁切（暂缓）

---

民间免费同人移植，仅供学习与交流；原作版权归属上海爱丽丝幻乐团 / 黄昏边境。
