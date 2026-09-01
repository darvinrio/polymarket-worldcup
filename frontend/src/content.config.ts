import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

/**
 * Schema for blog posts. Keys intentionally match the frontmatter already used
 * by the author's posts (`date`, `tags`) so no existing file needs renaming.
 */
const blogSchema = z.object({
  /** Post headline, rendered with the display font. */
  title: z.string(),
  /** Publish date; ISO strings are coerced to UTC-midnight Date objects. */
  date: z.coerce.date(),
  /** Short summary shown on index cards and used as the meta description. */
  description: z.string(),
  /** Optional topic tags, rendered as quiet grayscale chips. */
  tags: z.array(z.string()).optional(),
  /** Drafts are excluded from the index and 404 on direct visits. */
  draft: z.boolean().default(false),
});

/** The `blog` collection: markdown + MDX posts in src/content/blog. */
const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: blogSchema,
});

export const collections = { blog };
