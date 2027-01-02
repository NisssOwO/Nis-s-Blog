import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

function parseDateCN(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T00:00:00+08:00`);
  }
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/.exec(s);
  if (m) {
    return new Date(`${m[1]}T${m[2]}:${m[3] ?? "00"}+08:00`);
  }
  return value;
}

const blog = defineCollection({
  loader: glob({
    pattern: '**/[^_]*.{md,mdx}',
    base: "./src/content/blog",
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    keywords: z.union([z.string(), z.array(z.string())]).optional(),
    tags: z.array(z.string()).optional(),
    categories: z.array(z.string()).optional(),
    pubDate: z.preprocess(parseDateCN, z.date()),
    updatedDate: z.preprocess(parseDateCN, z.date()).optional(),
    cover: z.string().optional(),
    excerpt: z.string().optional(),
    comment: z.boolean().optional(),
    outdated: z.boolean().optional(),
    toc: z.boolean().optional(),
    author: z.string().optional(),
    sponsor: z.boolean().optional(),
    copyright: z.boolean().optional(),
    share: z.boolean().optional(),
    sticky: z.boolean().optional(),
  }),
});

export const collections = { blog };
