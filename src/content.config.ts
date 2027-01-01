import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    status: z.enum(['draft', 'incoming', 'published']),
    featured: z.boolean().default(false),
    order: z.number().default(100),
    summary: z.string().optional(),
    description: z.string().optional(),
    repository: z.string().url().optional(),
    website: z.string().url().optional(),
    logo: z
      .object({
        src: z.string(),
        alt: z.string().default(''),
      })
      .optional(),
    image: z
      .object({
        src: z.string(),
        alt: z.string(),
        width: z.number(),
        height: z.number(),
      })
      .optional(),
    warning: z.string().optional(),
    warningShort: z.string().optional(),
  }),
});
const experiments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/experiments' }),
  schema: z.object({
    title: z.string(),
    status: z.enum(['draft', 'incoming', 'published']),
    summary: z.string().optional(),
    order: z.number().default(100),
  }),
});
export const collections = { projects, experiments };
