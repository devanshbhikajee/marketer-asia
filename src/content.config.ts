import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// WordPress dates are UTC but carry no timezone; parse them as UTC so builds are identical anywhere.
const utcDate = z.string().transform((s) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`));

const seo = {
  seoTitle: z.string().optional(),
  description: z.string().optional(),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  ogImage: z.string().optional(),
  readingTime: z.string().optional(),
};

const posts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: utcDate,
    updated: utcDate,
    excerpt: z.string(),
    category: z.enum(['interviews', 'case-studies']),
    tags: z.array(z.string()).default([]),
    image: z.string(),
    imageAlt: z.string().default(''),
    imageWidth: z.number(),
    imageHeight: z.number(),
    toc: z.array(z.object({ id: z.string(), label: z.string() })).optional(),
    ...seo,
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string(), date: utcDate, updated: utcDate, ...seo }),
});

export const collections = { posts, pages };
