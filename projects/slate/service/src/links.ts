import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import type { Item, ItemSource } from "./item.js";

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

/** The first link in some Markdown that could act on another app but that Slate does not open. */
export function unopenedLink(markdown: string): string | undefined {
  return linkUrls(
    unified().use(remarkParse).use(remarkGfm).parse(markdown),
  ).find((url) => {
    const protocol = URL.parse(url)?.protocol;
    return (
      protocol !== undefined && !actsOnNoApp.has(protocol) && !opensInSlate(url)
    );
  });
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

type Reference = Extract<ItemSource, { kind: "reference" }>;

/** A source as the web UI gets it: a reference has the link that opens it, or null. */
export type WebSource =
  Exclude<ItemSource, Reference> | (Reference & { openUrl: string | null });

export type WebItem = Omit<Item, "sources"> & { sources: WebSource[] };

export function webItem(item: Item, home: string): WebItem {
  return {
    ...item,
    sources: item.sources.map((source) =>
      source.kind === "reference"
        ? { ...source, openUrl: referenceOpenUrl(source.text, home) }
        : source,
    ),
  };
}

/** A full path to a Markdown file, with an optional line and column, then an optional heading. */
const notePath = /^(~?\/[^#]*?\.md)(?::\d+)*(#.*)?$/i;

function referenceOpenUrl(text: string, home: string): string | null {
  if (opensInSlate(text)) {
    return text;
  }
  const note = notePath.exec(text);
  if (note === null) {
    return null;
  }
  const [, path = "", heading = ""] = note;
  const fullPath = path.startsWith("~/") ? home + path.slice(1) : path;
  return `obsidian://open?path=${encodeURIComponent(fullPath + heading)}`;
}
