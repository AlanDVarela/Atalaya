// Toma las capturas de pantalla de la app que viven en docs/capturas/ y se usan en el README y en la presentación.
// Usa Chrome sin pantalla y su protocolo de depuración (sin dependencias; requiere Node 22+ por WebSocket global).
//
//   PASSWORD=<contraseña de los usuarios demo> node docs/capturas/capturar.mjs
//   (CHROME=/ruta/a/chrome si no está en la ruta de macOS; WEB=http://localhost:5173;
//    SOLO=02-panel,04-captura-ia para repetir solo algunas)
//
// La app debe estar corriendo (npm run up) con los usuarios y las solicitudes de demostración.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WEB = process.env.WEB ?? 'http://localhost:5173';
const PASSWORD = process.env.PASSWORD;
if (!PASSWORD) throw new Error('Define PASSWORD con la contraseña de los usuarios demo.');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'atalaya-'))}`, '--hide-scrollbars', '--no-first-run', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0;
const pendientes = new Map();
const eventos = [];
async function conectar() {
  for (let i = 0; i < 50; i++) {
    try {
      const lista = await (await fetch('http://127.0.0.1:9333/json/list')).json();
      const pagina = lista.find((t) => t.type === 'page');
      if (pagina) { ws = new WebSocket(pagina.webSocketDebuggerUrl); await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; }); break; }
    } catch { /* Chrome aún arranca */ }
    await dormir(200);
  }
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pendientes.has(d.id)) { const { ok, mal } = pendientes.get(d.id); pendientes.delete(d.id); d.error ? mal(new Error(d.error.message)) : ok(d.result); } else eventos.push(d.method);
  };
}
const enviar = (method, params = {}) => new Promise((ok, mal) => { const i = ++id; pendientes.set(i, { ok, mal }); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluar = async (expression) => (await enviar('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
async function ir(ruta, espera = 2200) { await enviar('Page.navigate', { url: `${WEB}${ruta}` }); await dormir(espera); }
const SOLO = process.env.SOLO?.split(',');
async function foto(nombre) {
  if (SOLO && !SOLO.includes(nombre)) return;
  const { data } = await enviar('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(AQUI, `${nombre}.png`), Buffer.from(data, 'base64'));
  console.log('  ✓', nombre);
}
async function entrar(correo) {
  await enviar('Network.clearBrowserCookies');
  await ir('/login', 800);
  const r = await evaluar(`fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'licitaia'},body:JSON.stringify({email:${JSON.stringify(correo)},password:${JSON.stringify(PASSWORD)}})}).then(r=>r.status)`);
  if (r !== 200) throw new Error(`No pude entrar como ${correo} (${r})`);
  await evaluar(`fetch('/api/auth/aceptar-legal',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'licitaia'},body:'{}'}).then(r=>r.status)`);
}
const folioId = async (folio) => evaluar(`fetch('/api/procedimientos').then(r=>r.json()).then(l=>(l.find(p=>p.folio.startsWith(${JSON.stringify(folio)}))||{}).id)`);
const clic = (selector) => evaluar(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(e){e.click();return true}return false})()`);

try {
  await conectar();
  await enviar('Page.enable'); await enviar('Network.enable');
  await enviar('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  console.log('Sin sesión');
  await ir('/login'); await foto('01-login');

  console.log('Área requirente');
  await entrar('requirente@demo.local');
  const compra = await folioId('LPL-001');
  const confidencial = await folioId('LPL-009');
  await ir('/panel');
  // El buscador del panel deja fuera pruebas sueltas y muestra solo las solicitudes de ejemplo (LPL-001 a LPL-009).
  await evaluar(`(()=>{const i=document.querySelector('input[aria-label="Buscar solicitudes"]');if(!i)return;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'LPL-00');i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await dormir(500); await foto('02-panel');
  await ir('/solicitudes?nuevo=1'); await foto('03-nueva-solicitud');
  await ir(`/solicitudes/${confidencial}/captura-ia`, 3000); await foto('04-captura-ia');
  await ir(`/solicitudes/${compra}/cuestionario/partidas`, 3000); await foto('05-captura-manual');
  await ir(`/solicitudes/${compra}?tab=documentos`, 3500); await foto('06-documentos');
  if (await clic('button[aria-label^="Ampliar Anexo"]')) { await dormir(1800); await foto('07-documento-ampliado'); }
  await ir(`/solicitudes/${confidencial}`, 3000); await foto('09-confidencial');
  await ir('/ayuda', 2500); await foto('10-ayuda');
  await ir('/ajustes?seccion=seguridad', 2500); await foto('11-ajustes-seguridad');

  console.log('Área técnica (asistente sin historial)');
  await entrar('tecnico@demo.local');
  await ir(`/solicitudes/${compra}`, 2500);
  await clic('button[aria-label="Abrir el asistente de IA"]'); await dormir(1500); await foto('08-asistente');

  console.log('Control interno');
  await entrar('control@demo.local');
  await ir('/bitacora', 3000); await foto('12-bitacora');

  if (SOLO && !SOLO.some((n) => /^1[345]-/.test(n))) { console.log('(sin administrador)'); } else {
  console.log('Administrador');
  await entrar(process.env.ADMIN_CORREO ?? 'capturas.admin@demo.local');
  await ir('/panel', 3000); await foto('13-admin-panel');
  await ir('/admin?tab=usuarios', 2500); await foto('14-admin-usuarios');
  await ir('/admin?tab=roles', 2500); await foto('15-admin-roles');
  }
} finally {
  chrome.kill();
}
