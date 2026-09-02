// @ts-check
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";
import react from "@astrojs/react";
import mdx from "@astrojs/mdx";
import vercel from "@astrojs/vercel";
import { unified } from "@astrojs/markdown-remark";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { visit } from "unist-util-visit";

/**
 * Wraps every markdown `<table>` in a horizontal scroll container (`div` with
 * the `table-scroll` class). Without the wrapper, a table wider than the
 * article stretches the page; with it, the table scrolls inside the container
 * while narrow tables still fill the container width (plugin `width: 100%`).
 *
 * @returns {(tree: import("hast").Root) => void} A unified transformer.
 */
function rehypeWrapTables() {
  /**
   * @param {import("hast").Root} tree - Hast tree to walk.
   * @returns {void}
   */
  return (tree) => {
    visit(
      tree,
      "element",
      /**
       * @param {import("hast").Element} node - Element currently visited.
       * @param {number | undefined} index - Index of the node in its parent.
       * @param {import("hast").Parents | undefined} parent - Node containing `node`.
       */
      (node, index, parent) => {
        if (node.tagName !== "table" || typeof index !== "number" || !parent) {
          return;
        }
        parent.children[index] = {
          type: "element",
          tagName: "div",
          properties: { className: ["table-scroll"] },
          children: [node],
        };
      },
    );
  };
}

// https://astro.build/config
export default defineConfig({
  // Blog posts use LaTeX math ($...$ / $$...$$). remark-math parses the math
  // before MDX's JSX parser sees the braces; rehype-katex renders the nodes.
  // The classic remark/rehype processor is required for those plugins (Astro
  // 7's default Sätteri processor has no math renderer).
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex, rehypeWrapTables],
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
  adapter: vercel(),
});
