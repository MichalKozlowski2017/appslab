/**
 * Contact sheet of built props, rendered with the game's lights.
 *   node games/kitten/tools/home/sheet.ts <out.jpg> <ids,comma> [yaw=25 cols=4 kitten=1 ...]
 */
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out, ids, ...options] = process.argv.slice(2);
const query = new URLSearchParams([['ids', ids!], ...options.map((o) => o.split('=') as [string, string])]);
const count = ids!.split(',').length;
const cols = Number(query.get('cols') ?? Math.min(4, count));
query.set('cols', String(cols));
const tile = Number(query.get('tile') ?? 480);
const server = await createServer({ root: resolve(import.meta.dirname, '../..'), server: { port: 5391, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: cols * tile, height: Math.ceil(count / cols) * tile } });
page.on('pageerror', (e) => console.error(String(e)));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(`http://localhost:${server.config.server.port}/tools/home/preview.html?${query}`);
await page.waitForSelector('body[data-ready]', { timeout: 30000 });
await page.screenshot({ path: out!, quality: 90, type: 'jpeg' });
await browser.close();
await server.close();
