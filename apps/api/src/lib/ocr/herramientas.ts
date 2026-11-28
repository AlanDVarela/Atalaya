import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { HttpError } from '../errors';

const run = promisify(execFile);
const exec = (cmd: string, args: string[], timeoutMs = 120_000) =>
  run(cmd, args, { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });

/** poppler-utils (pdfinfo, pdftotext, pdftoppm) y tesseract-ocr con el idioma español. */
export async function herramientasOcr(): Promise<{ ok: boolean; faltan: string[] }> {
  const faltan: string[] = [];
  for (const [cmd, args] of [['pdfinfo', ['-v']], ['pdftotext', ['-v']], ['pdftoppm', ['-v']], ['tesseract', ['--version']]] as const) {
    try {
      await exec(cmd, [...args], 10_000);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') faltan.push(cmd);
    }
  }
  if (!faltan.includes('tesseract')) {
    const langs = await exec('tesseract', ['--list-langs'], 10_000).catch(() => ({ stdout: '', stderr: '' }));
    if (!/\bspa\b/.test(`${langs.stdout}\n${langs.stderr}`)) faltan.push('tesseract-ocr-spa');
  }
  return { ok: faltan.length === 0, faltan };
}

export async function totalPaginas(pdf: string): Promise<number> {
  const { stdout } = await exec('pdfinfo', [pdf], 30_000);
  const n = Number(/^Pages:\s+(\d+)/m.exec(stdout)?.[1]);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(422, 'No se pudo leer el PDF (¿está dañado o protegido con contraseña?)');
  return n;
}

export async function textoNativo(pdf: string, pagina: number): Promise<string> {
  const { stdout } = await exec('pdftotext', ['-f', String(pagina), '-l', String(pagina), '-layout', '-enc', 'UTF-8', pdf, '-'], 60_000);
  return stdout;
}

/** ¿La página trae texto utilizable? Una página escaneada devuelve vacío o pura basura de espacios. */
export const textoUtil = (t: string) => (t.match(/\p{L}/gu)?.length ?? 0) >= 25;

/** Renderiza la página a PNG (300 dpi para OCR; menos para mostrarla en pantalla) y devuelve la ruta. */
export async function renderizar(pdf: string, pagina: number, dir: string, dpi = 300): Promise<string> {
  const base = join(dir, `p${pagina}`);
  await exec('pdftoppm', ['-r', String(dpi), '-f', String(pagina), '-l', String(pagina), '-png', '-singlefile', pdf, base], 120_000);
  return `${base}.png`;
}

/** Tesseract en español. Devuelve el texto por líneas y la confianza media de las palabras (0-100). */
export async function ocrImagen(png: string): Promise<{ texto: string; confianza: number | null }> {
  const { stdout } = await exec('tesseract', [png, 'stdout', '-l', 'spa', '--psm', '3', 'tsv'], 240_000);
  const lineas = new Map<string, string[]>();
  let suma = 0;
  let n = 0;
  for (const fila of stdout.split('\n').slice(1)) {
    const c = fila.split('\t');
    if (c.length < 12 || c[0] !== '5') continue; // nivel 5 = palabra
    const conf = Number(c[10]);
    const palabra = c.slice(11).join('\t').trim();
    if (!palabra || conf < 0) continue;
    const clave = `${c[2]}.${c[3]}.${c[4]}`; // bloque.párrafo.línea
    (lineas.get(clave) ?? lineas.set(clave, []).get(clave)!).push(palabra);
    suma += conf;
    n++;
  }
  return { texto: [...lineas.values()].map((l) => l.join(' ')).join('\n'), confianza: n ? Math.round((suma / n) * 10) / 10 : null };
}
