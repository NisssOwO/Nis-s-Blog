# Nisの神秘仓库 — AI 发帖与内容维护说明

本文档给 AI 助手（或你自己）查阅。以后你想让 AI 帮忙发帖、记日志、更新项目时，直接把这份文件（或让 AI 先读 `AI_GUIDE.md`）丢给它就行。

---

## 1. 站点基本信息

- **站名**：`Nisの神秘仓库`
- **站长**：`NisssOwO`（简介：`擅长不务正业`）
- **线上地址**：`https://nisssowo.github.io/Nis-s-Blog/`
- **网页后台（Sveltia CMS）**：`https://nisssowo.github.io/Nis-s-Blog/admin/`
- **GitHub 仓库**：`https://github.com/NisssOwO/Nis-s-Blog`（分支：`main`，推送后由 GitHub Actions 自动构建部署）
- **技术栈**：Astro + `astro-theme-reimu` + Giscus（评论基于 GitHub Discussions）

---

## 2. 目录与关键文件

| 用途 | 路径 |
| :--- | :--- |
| 文章 / 日志 / 杂谈 | `src/content/blog/YYYY-MM-DD-slug.md`（或 `.mdx`） |
| 项目清单页 | `src/pages/projects.mdx` |
| 留言板说明页 | `src/pages/guestbook.mdx` |
| 关于我页面 | `src/pages/about.mdx` |
| 上传图片存放目录 | `public/images/uploads/` |
| 站点与导航、Giscus 配置 | `src/config.ts` |
| 站点域名与 `base` 路径 | `astro.config.mjs` |
| 一键生成草稿脚本 | `scripts/new-post.mjs`（`npm run new`） |
| 网页后台配置 | `public/admin/config.yml` |

---

## 3. 写新文章 / 日志 / 杂谈的规范

### 文件路径与命名

- 放到 `src/content/blog/` 下，推荐使用：`YYYY-MM-DD-英文或拼音短名.md`
- 也可以直接运行：`npm run new -- "标题" 日志 标签1,标签2`

### Frontmatter 模板（严格遵循 `src/content.config.ts`）

```markdown
---
title: '标题'
description: '一句话简介（用于 SEO 和列表描述）'
excerpt: '纯文字卡片摘要（务必填，避免首页卡片露出 ** 或 ` 等 Markdown 符号）'
pubDate: '2027-01-02 14:20' # 无时区后缀时默认按北京时间（UTC+8）解析
categories: ['日志']
tags: ['进度', '踩坑']
# 以下均为可选字段：
# updatedDate: '2027-01-03'
# cover: '/Nis-s-Blog/images/uploads/xxx.png'
# sticky: true
# comment: true
# toc: true
---

正文内容……
```

### 分类约定（对应顶部导航栏）

- **`杂谈`**：随笔、奇奇怪怪的想法、公告（显示在「杂谈」栏目）
- **`日志`**：开发进度、每日记录、踩坑总结（显示在「日志」栏目）
- **`项目`**：项目介绍、里程碑、版本发布文章

### 必须注意的路径规则

因为 `astro.config.mjs` 设置了 `base: '/Nis-s-Blog'`：

- **正文里的站内链接必须带 `/Nis-s-Blog` 前缀**：
  - 正确：`[项目](/Nis-s-Blog/projects)`、`[留言板](/Nis-s-Blog/guestbook)`、`[首页](/Nis-s-Blog/)`
  - 错误：`[项目](/projects)`（线上会 404）
- **图片放到 `public/images/uploads/` 后，正文引用写**：
  - `![说明](/Nis-s-Blog/images/uploads/图片文件名.png)`
- **不要改动**：`astro.config.mjs` 里的 `site` / `base`、`src/config.ts` 里的 `giscus` 参数（除非站长明确要求）。

---

## 4. 更新固定页面

### 更新「项目清单」（`src/pages/projects.mdx`）

保持原有 frontmatter 不变，在 Markdown 表格里新增或修改行：

```markdown
| **项目名** | 进行中 | 一句话简介 | [仓库/演示](https://...) |
```

常用状态标签：`规划中` / `进行中` / `暂停摸鱼` / `已完成` / `已归档`。

---

## 5. 发布前校验与推送命令

```powershell
# 1. 本地构建校验（确保没有 frontmatter 或语法报错）
npm run build

# 2. 提交并推送（推送后 GitHub Actions 会自动上线，约 1~2 分钟）
git add .
git commit -m "post: 简短说明"
git push origin main
```

> 如遇 GitHub 连接失败，检查本机系统代理端口（目前电脑系统代理为 `127.0.0.1:7890`），可临时执行：
> `git -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push origin main`

---

## 6. 你可以直接复制给 AI 的指令模板

### 发一篇日志 / 杂谈

> 先读 `AI_GUIDE.md`。帮我在 `src/content/blog/` 新建一篇分类为「日志」的文章，标题叫 `xxx`，内容要点如下：……（记得写纯文字 `excerpt`）。写完跑 `npm run build` 校验，然后 commit 并 push。

### 更新项目清单

> 先读 `AI_GUIDE.md`。帮我在 `src/pages/projects.mdx` 里新增/更新项目：名称 `xxx`，状态 `进行中`，简介 `xxx`，链接 `xxx`。改完校验构建并 push。

### 直接用网页后台发（不需要 AI 改仓库时）

打开 `https://nisssowo.github.io/Nis-s-Blog/admin/`，填表点 **Publish** 即可；或者让 AI 帮你按上面模板生成内容，你直接复制粘贴进后台。
