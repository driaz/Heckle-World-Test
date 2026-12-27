// node scripts/standalone.mjs   -> dist/fly/index.html: the Image C page in fly mode as one file, nothing to load, opens by double click
import { build } from 'vite';
import path from 'path'; import fs from 'fs';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'dist', 'fly', 'index.html');
const res = await build({ root, configFile: false, logLevel: 'warn', build: { write: false, modulePreload: false, chunkSizeWarningLimit: 2000, rollupOptions: { input: path.join(root, 'src/main-c.js'), output: { format: 'iife' } } } });
const js = (Array.isArray(res) ? res[0] : res).output.find(o => o.type === 'chunk').code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Blockfield free fly</title>
<meta name="claude:search" content="A 3D world of floating grass and brick islands with a castle, drawn in the browser. Fly freely with the mouse and W A S D to look at any part of it up close, from any side. Bright toy-like style, like a platform game map.">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<style>html,body{margin:0;height:100%;background:#6db4ee;overflow:hidden}canvas{display:block}#wait{position:fixed;inset:0;display:grid;place-content:center;padding:24px;text-align:center;color:#0c1e34;font:600 18px/1.5 system-ui,sans-serif}</style></head>
<body><p id="wait">Building the world. This takes a few seconds.</p>
<script>
window.BLOCKFIELD_QUERY = 'fly';
// two frames first, so that the message is on screen before the build holds up the page
const wait = document.getElementById('wait'), start = () => { try { world(); wait.remove(); } catch (e) { wait.textContent = 'The 3D view could not start: ' + e.message; throw e; } };
setTimeout(start, 120);
function world() {
${js}
}
</script></body></html>
`);
console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
