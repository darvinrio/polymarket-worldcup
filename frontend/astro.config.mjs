// @ts-check
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// https://astro.build/config
export default defineConfig({
  // Blog posts use LaTeX math ($...$ / $$...$$). remark-math parses the math
  // before MDX's JSX parser sees the braces; rehype-katex renders the nodes.
  // The classic remark/rehype processor is required for those plugins (Astro
  // 7's default Sätteri processor has no math renderer).
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },

  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: "http://localhost:8000",
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
      },
    },
  },

  integrations: [mdx(), react()],
});
