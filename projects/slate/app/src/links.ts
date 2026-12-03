import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

// The service and the desktop app share these rules in service/src/links.ts, which the web UI
// repeats because it does not bundle service code.

/**
 * Whether Slate opens a link: web pages, Claude Desktop sessions, and notes in Obsidian.
 * Obsidian's other actions can create or overwrite notes, so only its open action is opened.
 */
export function opensInSlate(url: string): boolean {
  const parsed = URL.parse(url);
  switch (parsed?.protocol) {
    case "https:":
    case "claude:":
      return true;
    case "obsidian:":
      return parsed.host === "open";
    default:
      return false;
  }
}

/** Markdown writes a bare web or email address as an http or mailto link, which acts on no app. */
const actsOnNoApp = new Set(["http:", "mailto:"]);

/** Why the service would refuse a description, if it links to an app in a way Slate does not open. */
export function descriptionLinkError(markdown: string): string | undefined {
  const link = linkUrls(
    unified().use(remarkParse).use(remarkGfm).parse(markdown),
  ).find((url) => {
    const protocol = URL.parse(url)?.protocol;
    return (
      protocol !== undefined && !actsOnNoApp.has(protocol) && !opensInSlate(url)
    );
  });
  return link === undefined
    ? undefined
    : `Give a description whose links Slate opens: https://, claude:// or obsidian://open links. Put ${link} in backticks to keep it as text`;
}

interface MarkdownNode {
  type: string;
  url?: string;
  children?: MarkdownNode[];
}

function linkUrls(node: MarkdownNode): string[] {
  const own =
    (node.type === "link" || node.type === "definition") &&
    node.url !== undefined
      ? [node.url]
      : [];
  return [...own, ...(node.children ?? []).flatMap(linkUrls)];
}
