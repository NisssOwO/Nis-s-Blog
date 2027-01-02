import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const BLOG_DIR = path.resolve(process.cwd(), 'src', 'content', 'blog');
const CATEGORY_MAP = {
  '1': '杂谈',
  '2': '日志',
  '3': '项目',
  杂谈: '杂谈',
  日志: '日志',
  项目: '项目',
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function getDateParts(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    timeStr: `${hh}${mi}`,
    displayTime: `${yyyy}-${mm}-${dd} ${hh}:${mi}`,
  };
}

function toSafeSlug(text, fallback) {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

function yamlQuote(str) {
  return `'${String(str).replace(/'/g, "''")}'`;
}

async function main() {
  fs.mkdirSync(BLOG_DIR, { recursive: true });
  const { dateStr, timeStr, displayTime } = getDateParts();

  const args = process.argv.slice(2);
  let title = '';
  let category = '杂谈';
  let tags = [];
  let desc = '';

  if (args.length > 0) {
    title = args[0].trim();
    if (args[1]) category = CATEGORY_MAP[args[1].trim()] || args[1].trim();
    if (args[2]) {
      tags = args[2]
        .split(/[,\s，]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    desc = title;
  } else {
    const rl = readline.createInterface({ input, output });
    try {
      const rawTitle = (await rl.question(`标题（回车默认「随手记 ${displayTime}」）: `)).trim();
      title = rawTitle || `随手记 ${displayTime}`;

      const rawCat = (await rl.question('分类 [1]杂谈 [2]日志 [3]项目（回车默认 1）: ')).trim();
      category = CATEGORY_MAP[rawCat] || rawCat || '杂谈';

      const rawTags = (await rl.question('标签（空格或逗号分隔，可回车跳过）: ')).trim();
      if (rawTags) {
        tags = rawTags
          .split(/[,\s，]+/)
          .map((s) => s.trim())
          .filter(Boolean);
      }

      const rawDesc = (await rl.question('一句话摘要（可回车跳过）: ')).trim();
      desc = rawDesc || title;
    } finally {
      rl.close();
    }
  }

  const slug = `${dateStr}-${toSafeSlug(title, `post-${timeStr}`)}`;
  let filePath = path.join(BLOG_DIR, `${slug}.md`);
  if (fs.existsSync(filePath)) {
    filePath = path.join(BLOG_DIR, `${slug}-${timeStr}.md`);
  }

  const tagsLine = tags.length > 0 ? `[${tags.map(yamlQuote).join(', ')}]` : '[]';
  const content = `---
title: ${yamlQuote(title)}
description: ${yamlQuote(desc)}
excerpt: ${yamlQuote(desc)}
pubDate: ${yamlQuote(displayTime)}
categories: [${yamlQuote(category)}]
tags: ${tagsLine}
---

在这里开始写正文……
`;

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`\n已生成新帖子：${path.relative(process.cwd(), filePath)}`);
  console.log(`分类：${category} | 标签：${tags.length ? tags.join(', ') : '无'}`);
  console.log('保存内容后刷新本地预览即可看到效果！\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
