// Dibuja video.html cuadro por cuadro con Chrome sin pantalla (cada cuadro es función del tiempo).
//   node render.mjs frames <carpeta> [desde] [hasta] [puerto]   → f00000.jpg … (30 fps)
//   node render.mjs stills <carpeta> t1,t2,t3                    → s_<t>.png (para revisar)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = dirname(fileURLToPath(import.meta.url));
const [modo, salida, a1, a2, a3] = process.argv.slice(2);
const FPS = 30, PUERTO = Number(a3 ?? 9555);
mkdirSync(salida, { recursive: true });
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PUERTO}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'v-'))}`, '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--window-size=1920,1080', '--disable-gpu-vsync', 'about:blank'], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PUERTO}/json/list`)).json(); const p = l.find((t) => t.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((o, m) => { ws.onopen = o; ws.onerror = m; }); break; } } catch {} await dormir(200); }
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const { ok, mal } = pend.get(d.id); pend.delete(d.id); d.error ? mal(new Error(d.error.message)) : ok(d.result); } };
const send = (method, params = {}) => new Promise((ok, mal) => { const i = ++id; pend.set(i, { ok, mal }); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file://' + join(AQUI, 'video.html') }); await dormir(800);
await send('Runtime.evaluate', { expression: 'window.ready', awaitPromise: true });
const T = (await send('Runtime.evaluate', { expression: 'TL.T', returnByValue: true })).result.value;
try {
  if (modo === 'stills') {
    for (const t of a1.split(',')) {
      await send('Runtime.evaluate', { expression: `render(${t})` });
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(salida, `s_${String(t).padStart(6, '0')}.png`), Buffer.from(data, 'base64'));
    }
  } else {
    const n = Math.round(T * FPS), desde = Number(a1 ?? 0), hasta = Math.min(n, Number(a2 ?? n));
    for (let f = desde; f < hasta; f++) {
      await send('Runtime.evaluate', { expression: `render(${f / FPS})` });
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true });
      writeFileSync(join(salida, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
      if (f % 150 === 0) console.log(`${PUERTO}: ${f}/${hasta}`);
    }
  }
} finally { chrome.kill(); }
