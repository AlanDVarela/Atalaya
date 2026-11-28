// Renderiza cada HTML a PNG con Chrome headless (CDP, sin dependencias). Uso: node render.mjs
// (opcional: CHROME=/ruta/al/navegador). Antes: python3 generar.py
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const jobs = [
  ['aws.html', '../arquitectura-aws.png', 2140, 1100],
  ['local.html', '../arquitectura-local.png', 1900, 1000],
  ['flujo.html', '../flujo-solicitud.png', 2000, 520],
];
const chrome = spawn(
  process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-port=9334', '--hide-scrollbars', '--force-device-scale-factor=1', '--user-data-dir=/tmp/atalaya-diag-chrome', '--allow-file-access-from-files', 'about:blank'],
  { stdio: 'ignore' },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 50; i++) {
  try { list = await (await fetch('http://127.0.0.1:9334/json')).json(); if (list.find((x) => x.type === 'page')) break; } catch {}
  await sleep(200);
}
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Page.enable');
for (const [src, out, w, h] of jobs) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file://' + path.join(dir, src) });
  await sleep(1200);
  await send('Runtime.evaluate', { expression: 'Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))', awaitPromise: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(dir, out), Buffer.from(r.result.data, 'base64'));
  console.log(out);
}
ws.close();
chrome.kill();
