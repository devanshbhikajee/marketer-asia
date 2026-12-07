import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const seo = {
  seoTitle: z.string().optional(),
  description: z.string().optional(),
  ogTitle: z.string().optional(),
  ogDescription: z.string().optional(),
  ogImage: z.string().optional(),
};

const posts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date(),
    excerpt: z.string(),
    category: z.enum(['interviews', 'case-studies']),
    tags: z.array(z.string()).default([]),
    image: z.string(),
    imageAlt: z.string().default(''),
    imageWidth: z.number(),
    imageHeight: z.number(),
    ...seo,
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string(), date: z.coerce.date(), updated: z.coerce.date(), ...seo }),
});

export const collections = { posts, pages };
