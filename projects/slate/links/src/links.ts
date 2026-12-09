import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

export function opensInSlate(url: string): boolean {
  const parsed = URL.parse(url);
  switch (parsed?.protocol) {
    case "https:":
    case "http:":
    case "mailto:":
    case "claude:":
      return true;
    // Obsidian's other actions can create or overwrite notes.
    case "obsidian:":
      return (
        parsed.host === "open" &&
        parsed.pathname === "" &&
        parsed.username === "" &&
        parsed.password === ""
      );
    default:
      return false;
  }
}

/** Markdown makes these links from bare chat addresses, which Slate shows as text. */
const shownAsText = new Set(["xmpp:"]);

export function descriptionLinkError(markdown: string): string | undefined {
  const link = linkUrls(
    unified().use(remarkParse).use(remarkGfm).parse(markdown),
  ).find((url) => {
    const protocol = URL.parse(url)?.protocol;
    return (
      protocol !== undefined && !shownAsText.has(protocol) && !opensInSlate(url)
    );
  });
  return link === undefined
    ? undefined
    : `Give a description whose links Slate opens: web, email, claude:// or obsidian://open links. Put ${link} in backticks, without link brackets, to keep it as text`;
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
