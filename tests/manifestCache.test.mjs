import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

async function runManifestFetch(network) {
  const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  const handlers = {};
  let cached = new Response('{"orientation":"portrait-primary"}', { headers: { "content-type": "application/json" } });
  const cache = {
    match: async () => cached?.clone(),
    put: async (_key, response) => { cached = response; },
  };
  const context = {
    URL, Response, Promise,
    self: { location: { origin: "https://example.com" }, addEventListener: (type, callback) => { handlers[type] = callback; } },
    caches: { open: async () => cache },
    fetch: network,
  };
  vm.runInNewContext(source, context);
  let response;
  handlers.fetch({
    request: { method: "GET", url: "https://example.com/manifest.json", mode: "cors" },
    respondWith: (promise) => { response = promise; },
  });
  return { response: await response, cached: await cached.json() };
}

test("actualiza el manifiesto desde la red aunque exista una copia antigua", async () => {
  const result = await runManifestFetch(async (_request, options) => {
    assert.equal(options.cache, "no-cache");
    return new Response('{"orientation":"any"}', { headers: { "content-type": "application/json" } });
  });
  assert.equal((await result.response.json()).orientation, "any");
  assert.equal(result.cached.orientation, "any");
});

test("sin conexión o ante HTML inesperado conserva el manifiesto anterior", async () => {
  for (const network of [
    async () => { throw new Error("offline"); },
    async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
  ]) {
    const result = await runManifestFetch(network);
    assert.equal((await result.response.json()).orientation, "portrait-primary");
    assert.equal(result.cached.orientation, "portrait-primary");
  }
});

test("el servidor pide revalidar el manifiesto", async () => {
  const config = await readFile(new URL("../netlify.toml", import.meta.url), "utf8");
  assert.match(config, /for = "\/manifest\.json"\s+\[headers\.values\]\s+Cache-Control = "no-cache"/);
});
