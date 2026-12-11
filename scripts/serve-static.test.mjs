import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { gunzipSync } from "node:zlib";
import { request as httpRequest } from "node:http";
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { test } from "node:test";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/modern-web-engineering-demo";

function request(port, pathname, headers = {}, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: "127.0.0.1", port, path: pathname, method, headers }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
    });
    req.on("error", reject);
    req.end();
  });
}

function listPagePayloads(routeDirectory) {
  const pending = [routeDirectory];
  const files = [];

  while (pending.length > 0) {
    const directory = pending.pop();
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const entryPath = resolve(directory, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile() && entry.name === "__PAGE__.txt") files.push(relative(routeDirectory, entryPath));
    }
  }

  return files.sort();
}

test("static preview matches deployed Pages gzip and cache headers for compressible assets", async (t) => {
  const html = await readFile("out/index.html", "utf8");
  const cssPaths = [...html.matchAll(/href="([^"]+\.css)"/g)].map((match) => match[1]);
  assert.ok(cssPaths.length, "production export should reference CSS assets");

  const server = spawn(process.execPath, ["scripts/serve-static.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, NEXT_PUBLIC_BASE_PATH: basePath, PORT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  server.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
  t.after(() => server.kill());

  let stdout = "";
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Static preview did not start. ${stderr}`)), 10_000);
    server.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    server.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
      const match = stdout.match(/127\.0\.0\.1:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(Number(match[1]));
      }
    });
    server.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Static preview exited with ${code}. ${stderr}`));
    });
  });

  const compressedPage = await request(port, `${basePath}/`, { "accept-encoding": "gzip" });
  assert.equal(compressedPage.status, 200);
  assert.equal(compressedPage.headers["content-encoding"], "gzip");
  assert.equal(compressedPage.headers["cache-control"], "max-age=600");
  assert.match(compressedPage.headers.vary, /Accept-Encoding/i);
  assert.match(gunzipSync(compressedPage.body).toString("utf8"), /Daymark workspace/);

  const compressedStylesheets = await Promise.all(cssPaths.map((cssPath) => request(port, cssPath, { "accept-encoding": "gzip" })));
  const designStylesheetIndex = compressedStylesheets.findIndex((response) =>
    response.headers["content-encoding"] === "gzip" && gunzipSync(response.body).toString("utf8").includes("@layer"),
  );
  assert.notEqual(designStylesheetIndex, -1, "production export should include a compressed layered design stylesheet");
  const cssPath = cssPaths[designStylesheetIndex];
  const compressedCss = compressedStylesheets[designStylesheetIndex];
  assert.equal(compressedCss.status, 200);
  assert.equal(compressedCss.headers["content-encoding"], "gzip");
  assert.ok(gunzipSync(compressedCss.body).byteLength > compressedCss.body.byteLength);

  const identityCss = await request(port, cssPath, { "accept-encoding": "gzip;q=0, identity;q=1" });
  assert.equal(identityCss.status, 200);
  assert.equal(identityCss.headers["content-encoding"], undefined);
  assert.match(identityCss.body.toString("utf8"), /@layer/);

  for (const payloadPath of [
    `${basePath}/dashboard/__next.!KGRlZmF1bHQp.dashboard.__PAGE__.txt`,
    `${basePath}/vi/dashboard/__next.$d$locale.vi.dashboard.__PAGE__.txt`,
    `${basePath}/vi/__next.$d$locale.vi.__PAGE__.txt`,
    `${basePath}/en-gb/__next.$d$locale.en-gb.__PAGE__.txt`,
  ]) {
    const payload = await request(port, payloadPath);
    const routePath = payloadPath.split("/__next.")[0].slice(basePath.length).replace(/^\/+/, "");
    const exportedPages = listPagePayloads(resolve("out", routePath));
    const allExportedPages = exportedPages.length ? [] : listPagePayloads(resolve("out")).slice(0, 40);
    assert.equal(
      payload.status,
      200,
      `${payloadPath} should resolve the exported RSC payload; route exports: ${exportedPages.join(", ") || "none"}; export payloads: ${allExportedPages.join(", ") || "none"}`,
    );
    assert.ok(payload.body.byteLength > 0, `${payloadPath} should return payload content`);
  }
});
