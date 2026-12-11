import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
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
const compressibleTypes = new Set([
  "text/css; charset=utf-8",
  "text/html; charset=utf-8",
  "text/plain; charset=utf-8",
  "text/javascript; charset=utf-8",
  "application/json; charset=utf-8",
  "image/svg+xml",
]);

function findUniquePagePayload(routeDirectory) {
  const pending = [routeDirectory];
  const matches = [];

  while (pending.length > 0 && matches.length < 2) {
    const directory = pending.pop();
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const entryPath = resolve(directory, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile() && entry.name === "__PAGE__.txt") matches.push(entryPath);
    }
  }

  return matches.length === 1 ? matches[0] : undefined;
}

function acceptsGzip(value = "") {
  const qualities = new Map(value.split(",").flatMap((encoding) => {
    const [name, ...parameters] = encoding.trim().toLowerCase().split(";");
    if (name !== "gzip" && name !== "*") return [];
    const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith("q="));
    const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
    return Number.isFinite(quality) ? [[name, quality]] : [];
  }));
  return (qualities.get("gzip") ?? qualities.get("*") ?? 0) > 0;
}

if (!existsSync(outputRoot)) {
  throw new Error("Static output was not found. Run npm run build before npm run preview.");
}

const server = createServer(async (request, response) => {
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
    // Windows Next.js exports can nest route-group and dynamic-locale RSC payloads.
    const nestedPayloads = [pathname.replace(/\.__PAGE__\.txt$/, "/__PAGE__.txt")];
    const encodedRoute = pathname.match(/^(.*\/__next\.(\$d\$locale|[^.]+))\.(.+)\.__PAGE__\.txt$/);
    if (encodedRoute) {
      const routeSegments = encodedRoute[3].split(".");
      nestedPayloads.unshift(`${encodedRoute[1]}/${routeSegments.join("/")}/__PAGE__.txt`);
      if (encodedRoute[2] === "$d$locale" && routeSegments.length > 0) {
        nestedPayloads.unshift(`${encodedRoute[1]}/${routeSegments.slice(1).join("/")}${routeSegments.length > 1 ? "/" : ""}__PAGE__.txt`);
      }
    }
    const nestedPayload = nestedPayloads
      .map((candidate) => resolve(outputRoot, `.${candidate}`))
      .find((candidate) => candidate.startsWith(`${outputRoot}${sep}`) && existsSync(candidate) && statSync(candidate).isFile());
    if (nestedPayload) filePath = nestedPayload;
    else if (encodedRoute) {
      const routePath = encodedRoute[1].replace(/\/__next\..*$/, "");
      const routeDirectory = resolve(outputRoot, `.${routePath}`);
      if (routeDirectory.startsWith(`${outputRoot}${sep}`) && existsSync(routeDirectory) && statSync(routeDirectory).isDirectory()) {
        const uniquePayload = findUniquePagePayload(routeDirectory);
        if (uniquePayload?.startsWith(`${outputRoot}${sep}`)) filePath = uniquePayload;
      }
    }
  }
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = resolve(filePath, "index.html");
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    const notFoundPath = resolve(outputRoot, "404.html");
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    createReadStream(notFoundPath).pipe(response);
    return;
  }

  const contentType = contentTypes[extname(filePath)] || "application/octet-stream";
  const canCompress = compressibleTypes.has(contentType);
  const headers = { "content-type": contentType, "cache-control": "max-age=600" };
  if (canCompress) headers.vary = "Accept-Encoding";
  const useGzip = canCompress && acceptsGzip(request.headers["accept-encoding"]);
  if (useGzip) headers["content-encoding"] = "gzip";
  response.writeHead(200, headers);
  if (request.method === "HEAD") {
    response.end();
    return;
  }

  try {
    if (useGzip) await pipeline(createReadStream(filePath), createGzip(), response);
    else await pipeline(createReadStream(filePath), response);
  } catch {
    response.destroy();
  }
});

server.listen(port, "127.0.0.1", () => {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Static preview server did not bind a TCP port.");
  console.log(`Static preview listening on http://127.0.0.1:${address.port}${basePath}/`);
});
