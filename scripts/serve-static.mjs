import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outputRoot = resolve(projectRoot, "out");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const port = Number(process.env.PORT || 4173);
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

if (!existsSync(outputRoot)) {
  throw new Error("Static output was not found. Run npm run build before npm run preview.");
}

createServer((request, response) => {
  const requestUrl = new URL(request.url || "/", "http://localhost");
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    response.writeHead(400).end("Invalid URL");
    return;
  }

  if (basePath && pathname.startsWith(`${basePath}/`)) pathname = pathname.slice(basePath.length);
  if (basePath && pathname === basePath) pathname = "/";
  if (pathname.includes("\0")) {
    response.writeHead(400).end("Invalid path");
    return;
  }

  let filePath = resolve(outputRoot, `.${pathname}`);
  if (filePath !== outputRoot && !filePath.startsWith(`${outputRoot}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  if (!existsSync(filePath) && pathname.endsWith(".__PAGE__.txt")) {
    // Windows Next.js exports nest RSC page payloads inside route-specific directories.
    const nestedPayloads = [pathname.replace(/\.__PAGE__\.txt$/, "/__PAGE__.txt")];
    const dynamicRoute = pathname.match(/^(.*\/__next\.\$d\$locale)\.(.+)\.__PAGE__\.txt$/);
    if (dynamicRoute) nestedPayloads.unshift(`${dynamicRoute[1]}/${dynamicRoute[2].replaceAll(".", "/")}/__PAGE__.txt`);
    const nestedPayload = nestedPayloads
      .map((candidate) => resolve(outputRoot, `.${candidate}`))
      .find((candidate) => candidate.startsWith(`${outputRoot}${sep}`) && existsSync(candidate) && statSync(candidate).isFile());
    if (nestedPayload) filePath = nestedPayload;
  }
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = resolve(filePath, "index.html");
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    const notFoundPath = resolve(outputRoot, "404.html");
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    createReadStream(notFoundPath).pipe(response);
    return;
  }

  response.writeHead(200, { "content-type": contentTypes[extname(filePath)] || "application/octet-stream" });
  createReadStream(filePath).pipe(response);
}).listen(port, "127.0.0.1", () => {
  console.log(`Static preview listening on http://127.0.0.1:${port}${basePath}/`);
});
