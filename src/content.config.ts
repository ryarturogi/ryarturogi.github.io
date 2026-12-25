import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** The articles' text, as it was published. Title, reading time and LinkedIn address are in src/i18n/profile.ts. */
const writing = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/writing' }),
  schema: z.object({
    published: z.date(),
    /** Left out when profile.ts already says what the article argues. */
    description: z.string().optional(),
    /** What stopped being true after it was published, and the day that was checked. Names in backticks are shown as code. */
    since: z.object({ checked: z.date(), notes: z.array(z.string()).min(1) }).optional(),
  }),
});

export const collections = { writing };
