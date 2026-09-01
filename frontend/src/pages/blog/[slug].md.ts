import type { APIRoute, InferGetStaticPropsType } from "astro";
import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";

/** Props passed to the endpoint for one statically generated post. */
interface EndpointProps {
  /** The published post to serialize as raw markdown. */
  post: CollectionEntry<"blog">;
}

/** Props inferred from `getStaticPaths`, typed for the `GET` handler. */
type Props = InferGetStaticPropsType<typeof getStaticPaths>;

/**
 * Removes `import` statements (and the blank lines around them) from the top
 * of a post body. Imports are MDX-only syntax and are meaningless in the
 * standalone markdown consumed by LLMs and readers.
 *
 * @param body - Raw post body as stored in the content collection.
 * @returns Body with leading imports and surrounding blank lines stripped.
 */
function stripLeadingImports(body: string): string {
  const lines: string[] = body.split("\n");
  let index = 0;
  while (
    index < lines.length &&
    (lines[index].trim() === "" || /^import\s/.test(lines[index]))
  ) {
    index += 1;
  }
  return lines.slice(index).join("\n");
}

/**
 * Serializes a post as standalone markdown: a small reconstructed frontmatter
 * block (`title`, ISO date) followed by the raw body. JSX component tags in
 * the body are left verbatim — acceptable for LLM consumption.
 *
 * @param post - Published post to serialize.
 * @returns Frontmatter plus body, terminated by a trailing newline.
 */
function serializePostMarkdown(post: CollectionEntry<"blog">): string {
  const isoDate: string = post.data.date.toISOString().slice(0, 10);
  const body: string = stripLeadingImports(post.body ?? "");
  return `---\ntitle: ${JSON.stringify(post.data.title)}\ndate: ${isoDate}\n---\n\n${body}\n`;
}

/**
 * Enumerates the raw-markdown routes for published posts. Drafts are
 * filtered out, so their `.md` URLs 404 in both dev and the static build.
 *
 * @returns Route params and props for every non-draft post.
 */
export async function getStaticPaths(): Promise<
  { params: { slug: string }; props: EndpointProps }[]
> {
  const posts: CollectionEntry<"blog">[] = await getCollection(
    "blog",
    (post) => !post.data.draft,
  );
  return posts.map((post) => {
    return {
      params: { slug: post.id },
      props: { post },
    };
  });
}

/**
 * Serves the post as plain text so "View as Markdown" renders inline in
 * browser tabs and the copy action can fetch it.
 *
 * @param context - Endpoint context; `props` carry the post to serialize.
 * @returns The post markdown as a `text/plain` response.
 */
export const GET: APIRoute = async (context): Promise<Response> => {
  const { post } = context.props as Props;
  return new Response(serializePostMarkdown(post), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
