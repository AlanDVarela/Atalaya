import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Card, EmptyState, ErrorMsg, LargeTitle } from '../components/ui';
import { api, type UsoIAResumen } from '../lib/api';

const usd = (n: number) => `$${n.toFixed(n < 0.01 ? 5 : 3)} USD`;
const FUNCION: Record<string, string> = { chat: 'Asistente (chat)', extraccion: 'Importar datos de un PDF', rag: 'Asistente general (RAG)', ocr: 'Lectura OCR' };

export function ConsumoIA() {
  const { data, error, isLoading } = useQuery({ queryKey: ['ia-uso'], queryFn: () => api<UsoIAResumen>('/ia/uso'), refetchInterval: 15000 });
  const maxDia = Math.max(0.000001, ...(data?.porDia.map((d) => d.costoUsd) ?? []));
  return (
    <>
      <LargeTitle sub="Gasto acumulado del módulo de IA contra el tope del proyecto">Consumo de IA</LargeTitle>
      <ErrorMsg error={error} />
      {isLoading && <p className="text-muted">Cargando…</p>}
      {data && (
        <div className="space-y-6">
          {(data.avisoOchentaPorCiento || data.topeAlcanzado) && (
            <div role="alert" className={`flex items-start gap-3 rounded-xl border p-4 text-[14px] ${data.topeAlcanzado ? 'border-err/30 bg-err/10 text-err' : 'border-warn/30 bg-warn/10 text-warn'}`}>
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
              <span>{data.topeAlcanzado ? 'Se alcanzó el límite de uso de IA del proyecto. El asistente está bloqueado.' : `Ya se usó el ${data.porcentaje} % del tope de IA.`}</span>
            </div>
          )}
          <Card className="p-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-[12px] text-muted">Gasto acumulado</div>
                <div className="tabular text-[32px] font-semibold leading-none tracking-[-0.02em]">{usd(data.gastadoUsd)}</div>
              </div>
              <div className="text-right text-[13px] text-muted">
                de {usd(data.topeUsd)}<br />modelo {data.modelo} · {data.modo === 'mock' ? 'modo de prueba (sin costo real)' : 'modo real'}
              </div>
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={data.porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label="Gasto contra el tope">
              <div className={`h-full rounded-full ${data.topeAlcanzado ? 'bg-err' : data.avisoOchentaPorCiento ? 'bg-warn' : 'bg-primary'}`} style={{ width: `${data.porcentaje}%` }} />
            </div>
            <div className="tabular mt-2 text-[12px] text-muted">{data.porcentaje} % del tope</div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card className="overflow-x-auto">
              <h2 className="px-5 pt-4 text-[15px] font-semibold">Por función</h2>
              {data.porFuncion.length === 0 ? <EmptyState titulo="Sin consumo todavía" /> : (
                <table className="mt-2 w-full text-left text-[14px]">
                  <thead className="bg-surface-2 text-[12px] text-muted"><tr><th scope="col" className="px-5 py-2">Función</th><th scope="col" className="px-3 py-2">Llamadas</th><th scope="col" className="px-3 py-2">Desde caché</th><th scope="col" className="px-5 py-2 text-right">Costo</th></tr></thead>
                  <tbody>{data.porFuncion.map((f) => (
                    <tr key={f.funcion} className="border-t border-sep"><td className="px-5 py-2.5">{FUNCION[f.funcion] ?? f.funcion}</td><td className="tabular px-3">{f.llamadas}</td><td className="tabular px-3">{f.desdeCache}</td><td className="tabular px-5 text-right">{usd(f.costoUsd)}</td></tr>
                  ))}</tbody>
                </table>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold">Por día</h2>
              {data.porDia.length === 0 ? <EmptyState titulo="Sin consumo todavía" /> : (
                <ul className="mt-3 space-y-2">
                  {data.porDia.slice(-14).map((d) => (
                    <li key={d.dia} className="flex items-center gap-3 text-[13px]">
                      <span className="tabular w-24 shrink-0 text-muted">{d.dia}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (d.costoUsd / maxDia) * 100)}%` }} /></span>
                      <span className="tabular w-28 shrink-0 text-right">{usd(d.costoUsd)} <span className="text-muted">· {d.llamadas}</span></span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
