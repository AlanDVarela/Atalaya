import { Fragment, type ReactNode } from 'react';

/** Cómo se dibuja una cita dentro del texto: [F1], [p. 3], [D2 p. 5]. */
export type RenderCita = (marca: string, clave: string) => ReactNode;

const CITA = '\\[(?:F\\d+|(?:D\\d+\\s+)?p\\.\\s*\\d+)\\]';
const INLINE = new RegExp(`(\\*\\*[^*\\n]+\\*\\*|\\*[^*\\s][^*\\n]*\\*|\`[^\`\\n]+\`|${CITA})`, 'g');
const ES_CITA = new RegExp(`^${CITA}$`);

function enLinea(texto: string, cita: RenderCita | undefined, k: string): ReactNode[] {
  return texto.split(INLINE).filter(Boolean).map((t, i) => {
    const clave = `${k}.${i}`;
    if (t.length > 4 && t.startsWith('**') && t.endsWith('**')) return <strong key={clave} className="font-semibold text-ink">{enLinea(t.slice(2, -2), cita, clave)}</strong>;
    if (t.length > 2 && t.startsWith('`') && t.endsWith('`')) return <code key={clave} className="rounded bg-card px-1.5 py-0.5 font-mono text-[12.5px] ring-1 ring-sep">{t.slice(1, -1)}</code>;
    if (t.length > 2 && t.startsWith('*') && t.endsWith('*')) return <em key={clave}>{enLinea(t.slice(1, -1), cita, clave)}</em>;
    if (ES_CITA.test(t)) return cita ? cita(t, clave) : <span key={clave}>{t}</span>;
    return <Fragment key={clave}>{t}</Fragment>;
  });
}

const VINETA = /^\s*[-*•]\s+(.*)$/;
const NUMERADA = /^\s*\d+[.)]\s+(.*)$/;
const TITULO = /^\s*#{1,4}\s+(.*)$/;

/**
 * Formato sencillo para las respuestas del asistente: párrafos, listas con viñetas o numeradas, **negritas**,
 * *cursivas*, `código` y encabezados. Se construye con elementos de React (nunca HTML en crudo), así que no
 * puede inyectar nada aunque el texto venga de un documento.
 */
export function Markdown({ texto, cita }: { texto: string; cita?: RenderCita }) {
  const lineas = texto.replace(/\r/g, '').split('\n');
  const bloques: ReactNode[] = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i]!;
    if (!l.trim()) { i++; continue; }

    if (TITULO.test(l)) {
      bloques.push(<p key={bloques.length} className="pt-1 text-[14px] font-semibold text-ink">{enLinea(TITULO.exec(l)![1]!, cita, `h${i}`)}</p>);
      i++;
      continue;
    }
    const lista = VINETA.test(l) ? 'ul' : NUMERADA.test(l) ? 'ol' : null;
    if (lista) {
      const re = lista === 'ul' ? VINETA : NUMERADA;
      const items: string[] = [];
      while (i < lineas.length && re.test(lineas[i]!)) { items.push(re.exec(lineas[i]!)![1]!); i++; }
      const Tag = lista;
      bloques.push(
        <Tag key={bloques.length} className={`space-y-1 pl-5 marker:text-muted ${lista === 'ul' ? 'list-disc' : 'list-decimal'}`}>
          {items.map((t, k) => <li key={k} className="pl-0.5">{enLinea(t, cita, `l${i}.${k}`)}</li>)}
        </Tag>,
      );
      continue;
    }
    const parrafo: string[] = [];
    while (i < lineas.length && lineas[i]!.trim() && !TITULO.test(lineas[i]!) && !VINETA.test(lineas[i]!) && !NUMERADA.test(lineas[i]!)) { parrafo.push(lineas[i]!); i++; }
    bloques.push(<p key={bloques.length} className="whitespace-pre-line">{enLinea(parrafo.join('\n'), cita, `p${i}`)}</p>);
  }
  return <div className="space-y-2.5 text-[14px] leading-relaxed text-ink-2">{bloques}</div>;
}
