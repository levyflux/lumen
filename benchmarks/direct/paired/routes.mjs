import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function routesFor(fixture, legacy, dependencies) {
  const { assets } = JSON.parse(readFileSync(join(fixture, 'direct-assets.json'), 'utf8'));
  const files = {
    '/browser.mjs': join(fixture, 'browser.mjs'),
    '/feed-worker.mjs': join(fixture, 'feed-worker.mjs'),
    '/lwc-adapter.mjs': join(fixture, 'lwc-adapter.mjs'),
    '/lumen-adapter.mjs': join(fixture, 'lumen-adapter.mjs'),
    '/direct-adapter.mjs': join(fixture, 'direct-adapter.mjs'),
    '/prior-adapter.mjs': join(fixture, 'prior-adapter.mjs'),
    '/lumen/sdk.mjs': join(legacy, 'sdk.mjs'),
    '/lumen/market-metrics.mjs': join(legacy, 'market-metrics.mjs'),
    '/lumen/index.html': join(legacy, 'index.html'),
    '/lwc/standalone.js': join(dependencies, 'node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.js'),
  };
  for (const [route, entry] of Object.entries(assets)) {
    assert(route.startsWith('/lumen/') && !Object.hasOwn(files, route), route);
    const filename = join(fixture, 'direct-product', entry.file);
    assert.equal(createHash('sha256').update(readFileSync(filename)).digest('hex'), entry.sha256, route);
    files[route] = filename;
  }
  return files;
}

export function contentType(path) {
  if (/\.(mjs|js)$/.test(path)) return 'text/javascript; charset=utf-8';
  if (path.endsWith('.css')) return 'text/css; charset=utf-8';
  if (path.endsWith('.wasm')) return 'application/wasm';
  if (path.endsWith('.json')) return 'application/json; charset=utf-8';
  if (path.endsWith('.svg')) return 'image/svg+xml';
  return 'text/html; charset=utf-8';
}

export function plotLocator(page, engine) {
  if (engine === 'lumen') return page.frameLocator('iframe').locator('#plot');
  if (engine === 'direct' || engine === 'prior') return page.locator('#surface #plot');
  return page.locator('#surface');
}
