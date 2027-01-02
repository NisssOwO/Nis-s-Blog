---
title: '开发记录：跨端联机与转向 Ad-Hoc 的过程'
description: '记录联机方案选型、PSP Wi-Fi 实测丢包与转向 Ad-Hoc、安卓端口限制以及锁步 v2 调优数据。'
excerpt: '记录联机采用 Input-Delay 锁步的原因、PSP 802.11b Wi-Fi 实测丢包后转向 Ad-Hoc 的过程、安卓端口限制修复以及锁步 v2 实测数据。'
pubDate: '2027-01-02 13:50'
categories: ['日志']
tags: ['东方绯想天', 'PSP移植', '联机', '踩坑']
toc: true
comment: true
---

返回 [项目记录](/Nis-s-Blog/blog/2027-01-02-th105-psp-overview/)。

---

## 1. 为什么用 Input-Delay 锁步而不是回滚

- 战斗期 PSP-3000 的 `FreeHeap` 谷值约 `3.9 MB`，上游对象包含较多嵌套堆容器，做全状态快照和回滚重演的内存/CPU 开销都不适合真机。
- 最终采用 `INetTransport` 抽象 + Input-Delay 锁步，网络栈按需加载（离线单机不提示 Wi-Fi，退回标题完整卸载，0 KB 泄漏）。
- 前期验证（`NET-P0`）：10,000 帧实战对局对比 JIT 与 Interpreter 逐帧哈希，差异为 `0`。

---

## 2. PSP Wi-Fi 实测结果与转向 Ad-Hoc

- 通过 `wpa2psp.prx` 连接家用 WPA2 Wi-Fi 后，PSP-3000 与 PC PPSSPP 打通了 5,820 帧 2-0 完整对局，`97 / 97` 次 `DETHASH` 零差异，`AUDIO ERR = 0`。
- 但实测同时暴露了 PSP 802.11b 的硬件瓶颈：上行丢包率 `28.2%–31.2%`，并伴有路由器踢线（`err=118 / 125`）与 `Netconf 0x80110001`。
- 后续决定放弃 PSP 真机 Infrastructure Wi-Fi 适配（保留 UDP 给 PC/手机局域网直连），在同一套 `INetTransport` 下接入 Ad-Hoc（`sceNetAdhoc` / `sceNetAdhocctl` / PPSSPP `--adhoc-server`）。内存占用约 `144 KB`，卸载泄漏 `0 KB`。

---

## 3. 联机过程中修掉的几个问题

- **安卓非 root 端口限制**：原 Ad-Hoc PDP 端口 `0x309 / 0x30A`（`777 / 778`）低于 `1024`，在安卓 PPSSPP 上无法绑定。统一迁至 `10810 / 10811`，并补齐 UDP ↔ Ad-Hoc 热切换释放。
- **端点比较**：`NetEndpoint` 原先只比较 `ipv4_be` 与 `port`，改为统一的 `psp_net_endpoint_equal()`（8 字节比较，C7 守卫）。
- **同步与战后状态**：`NET-P3C` 修复了 `READY_BARRIER` 加载期误回 `READY_ACK` 抢跑，以及 `phase 5` 胜利台词读物理手柄导致对端无法进入战后菜单的问题。

---

## 4. 锁步 v2 调整与实测数据

`NET-EXP-1.5` 的两项主要改动：用 RTT 样本中位数估算单程延迟并从帧优势中扣除对应帧数；移除战斗稳态遥测日志与自动调档后的同步 `psp_log_flush()`（C14 守卫）。

| 条件（双 PPSSPPHeadless） | 基线 sim-FPS | 新版 sim-FPS | `upd_ms ≥ 5 ms` 尖峰 |
| :--- | :---: | :---: | :---: |
| 50 ms RTT ±10 ms, 0% 丢包 (D6) | `50.0` | `58.9–59.2` | `2 → 0` |
| 115 ms RTT ±20 ms, 0% 丢包 (D6) | `50.0` | `58.6–59.1` | `2 → 0` |
| 115 ms RTT ±20 ms, 2% 丢包 (D6) | `50.1` | `58.4–58.5` | `2 → 0` |
| 115 ms RTT ±20 ms, 2% 丢包 (手动 D8) | — | `58.9–59.2` | `0` |

自动延迟上限保持 `D6`，`D8` 留作手动选项。

---

## 5. 信标房间列表与 ISO 绝对路径（`NET-EXP-2` / `ISO-PATH-1`）

- **Ad-Hoc `T5NB` 信标**：房主等待期间每 500 ms 广播 26B `T5NB` 信标（`kNetDiscoveryPort = 10802`），客户端维护 8 房间 / 3s TTL 稳定列表（8 字节端点去重，兼容旧 `TH105RM` 对端）。
- **路径统一**：`net_last_ip.txt` 与回放保存/列表全部统一至 `ms0:/PSP/GAME/TH105PSP/`（自动建目录），`CFileList::go_parent_directory()` 增加根目录守卫，确保 UMD `.iso` 启动读写一致。
- **验证**：双 `PPSSPPHeadless`（`PortOffset=0 / 10000`）16:9 / 4:3 与 `1,091/1,091` 单测通过。

---

## 6. 联机菜单原版化视觉（`POLISH-1`）

- 移除 `psp_net_menu.cpp` 原先的不透明纯色遮罩，改用默认 `ScopedAspect43Clip` 透出底层动态标题背景并裁出 4:3 纯黑对称边。
- 复用 `th105_sys.tpak` 既有 `data/menu/menuback.dat` 上下羊皮纸条（`draw_profile_overlay(0xff)`），关闭菜单时对称调用 `psp_profile_overlay_release()`，0 KB 显存泄漏、零 `.tpak` 与字库改动。
- 统一暖金/乳白配色、渐变紫条高亮与边框卡片，16:9 / 4:3 各子页（模式选择、Ad-Hoc 主页、房间列表、UDP 主页）实拍通过。
