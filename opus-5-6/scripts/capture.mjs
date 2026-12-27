// node scripts/capture.mjs <name.jpg|png> [cam] [extra query] [page]   -> shots/<name>, page is index.html (Image B) or c.html (Image C)
import { createRequire } from 'module';
import { createServer } from 'vite';
import path from 'path'; import fs from 'fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const root = path.resolve(import.meta.dirname, '..');
const [name = `shot-${Date.now()}.jpg`, cam = '', extra = '', page = ''] = process.argv.slice(2);
const out = path.join(root, 'shots', name);
if (fs.existsSync(out)) { console.error('refusing to overwrite ' + out); process.exit(1); }
const srv = await createServer({ root, logLevel: 'error', server: { port: 0, hmr: false } });
await srv.listen();
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
p.on('console', m => { if (!/GPU stall|GL Driver/.test(m.text())) console.log('[page]', m.text().slice(0, 1500)); });
const die = m => { console.log(m); process.exit(1); };
p.on('pageerror', e => die('[error] ' + e.stack));
p.on('response', r => { if (r.status() >= 400) die('[http ' + r.status() + '] ' + r.url()); });
const t = Date.now();
await p.goto(`http://localhost:${srv.httpServer.address().port}/${page}?capture=1&cam=${cam}&${extra}`);
await p.waitForFunction(() => window.__ready, null, { timeout: 110000, polling: 300 });
await p.screenshot({ path: out, timeout: 180000, ...(out.endsWith('.jpg') ? { type: 'jpeg', quality: 93 } : {}) });
console.log(out, JSON.stringify(await p.evaluate(() => window.__stats)), ((Date.now() - t) / 1000).toFixed(1) + 's');
await b.close(); await srv.close(); process.exit(0);
