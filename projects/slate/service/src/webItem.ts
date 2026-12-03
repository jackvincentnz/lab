import { opensInSlate } from "../../links/src/links.js";
import type { Item, ItemSource } from "./item.js";

type Reference = Extract<ItemSource, { kind: "reference" }>;

export interface WebReference extends Reference {
  openUrl: string | null;
}

export type WebSource = Exclude<ItemSource, Reference> | WebReference;

export interface WebItem extends Omit<Item, "sources"> {
  sources: WebSource[];
}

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

const notePath = /^(~?\/.*?\.md)(?::\d+(?:-\d+)?)*(#.*)?$/i;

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
  try {
    return `obsidian://open?path=${encodeURIComponent(fullPath + heading)}`;
  } catch {
    // A reference can hold half of a surrogate pair, which has no URL encoding.
    return null;
  }
}
