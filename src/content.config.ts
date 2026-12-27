import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const experience = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/experience' }),
  schema: z.object({
    order: z.number(),
    company: z.string(),
    formerly: z.string().optional(),
    dates: z.string(),
    title: z.string(),
    earlierTitles: z.array(z.object({ name: z.string(), dates: z.string() })).default([]),
    tech: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    kind: z.string(),
    year: z.string(),
    hasPage: z.boolean().default(false),
    links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
  }),
});

export const collections = { experience, projects };
