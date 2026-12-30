---
title: '欢迎来到 Nisの神秘仓库'
description: '开张大吉：以后用来囤项目、写日志、发奇奇怪怪东西的地方。'
excerpt: '开张大吉：以后用来囤项目、写日志、发奇奇怪怪东西的地方。'
pubDate: '2026-12-30'
categories: ['杂谈']
tags: ['公告', '开张']
sticky: true
---

欢迎来到 **Nisの神秘仓库**！

这里是 `NisssOwO`（擅长不务正业）的自留地，主要用来放三类东西：

1. **项目**：正在做或做完的小玩意儿（汇总在 [项目](/Nis-s-Blog/projects) 页）。
2. **日志**：开发进度、踩坑记录、偶尔的阶段性总结。
3. **杂谈**：奇奇怪怪的想法、碎碎念、以及不知道放哪里的发帖。

## 怎么写新文章

在 `src/content/blog/` 下新建一个 `.md` 或 `.mdx` 文件，顶部写上：

```markdown
---
title: '文章标题'
description: '一句话简介'
pubDate: '2026-12-30'
categories: ['日志']
tags: ['进度']
---

正文内容……
```

推送到 GitHub 仓库的 `main` 分支后，GitHub Actions 会自动构建并发布到 GitHub Pages。
