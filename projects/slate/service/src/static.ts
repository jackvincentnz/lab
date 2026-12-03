import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { pipeline } from "node:stream";

const contentTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

export async function serveFile(
  folder: string,
  method: string | undefined,
  pathname: string,
  response: ServerResponse,
): Promise<void> {
  const root = resolve(folder);
  const path = decodePath(pathname);
  const requested = join(root, path);
  const isPage =
    (method === "GET" || method === "HEAD") && extname(path) === "";
  const file = isPage ? join(root, "index.html") : requested;
  const stats = requested.startsWith(root + sep)
    ? await stat(file).catch(() => undefined)
    : undefined;

  if (!stats?.isFile()) {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, {
    "content-length": stats.size,
    "content-type": contentTypes[extname(file)] ?? "application/octet-stream",
  });
  // Destroys both streams if the file cannot be read or the client goes away.
  pipeline(createReadStream(file), response, () => undefined);
}

function decodePath(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return "";
  }
}
