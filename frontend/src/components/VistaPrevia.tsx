import type { ConteoTipos, EpsConfig, Previsualizacion } from '../api'
import { problemas } from '../avisos'
import { IconFlecha, IconSpinner } from '../icons'
import type { TotalLote } from '../valores'
import EstructuraSalida from './EstructuraSalida'
import ValorLote from './ValorLote'

export type EstadoPrevia =
  | { tipo: 'cargando'; conteoLocal: ConteoTipos | null }
  | { tipo: 'ok'; datos: Previsualizacion }
  | { tipo: 'error'; mensaje: string; conteoLocal: ConteoTipos | null }

interface Props {
  eps: EpsConfig
  /** null = todavía no hay ZIP en el lote */
  estado: EstadoPrevia | null
  /** null mientras se leen los XML */
  total: TotalLote | null
}

const TIPOS: { clave: keyof ConteoTipos; titulo: string }[] = [
  { clave: 'pdf', titulo: 'PDF' },
  { clave: 'rips', titulo: 'RIPS' },
  { clave: 'cuv', titulo: 'CUV' },
  { clave: 'xml', titulo: 'XML' },
  { clave: 'otros', titulo: 'Otros' },
]

/** Pone una factura real del lote en el árbol de ejemplo de la aseguradora. */
function conFactura(estructura: string[], factura: string): string[] {
  const ejemplo = /SI(\d+)/.exec(estructura.join('\n'))?.[1]
  const numero = /\d+$/.exec(factura)?.[0]
  if (!ejemplo || !numero || !factura.startsWith('SI')) return estructura
  // El número de proceso del CUV solo se conoce al abrir el archivo
  return estructura.map((l) => l.replaceAll(ejemplo, numero).replace(/_ID\d+_/, '_ID…_'))
}

/** Siempre a la vista: qué trae el lote y cómo va a quedar la descarga, antes de renombrar. */
export default function VistaPrevia({ eps, estado, total: valor }: Props) {
  const datos = estado?.tipo === 'ok' ? estado.datos : null
  const conteo = datos?.conteo ?? (estado && estado.tipo !== 'ok' ? estado.conteoLocal : null)
  const total = datos?.facturas.length ?? 0
  const completas = datos ? datos.facturas.filter((f) => !problemas(f, datos)) : []
  const factura = completas[0]?.factura
  const estructura = eps.estructura ?? []

  return (
    <section aria-labelledby="previa-titulo" aria-busy={estado?.tipo === 'cargando'} className="rounded-md bg-hoja xl:max-h-[calc(100dvh-2.5rem)] xl:overflow-y-auto">
      <header className="flex items-center justify-between gap-3 border-b border-linea px-5 py-3.5">
        <h2 id="previa-titulo" className="text-lg font-bold">
          Vista previa
        </h2>
        {estado?.tipo === 'cargando' && (
          <span className="flex items-center gap-1.5 text-sm text-gris" role="status">
            <IconSpinner size={14} /> Revisando…
          </span>
        )}
      </header>

      {estado?.tipo === 'error' && (
        <p className="border-b border-linea px-5 py-4">
          No se pudo revisar el lote ({estado.mensaje}). Puedes renombrarlo de todas formas.
        </p>
      )}

      {datos && total > 0 && (
        <div className="border-b border-linea px-5 py-4">
          {valor && (
            <div className="mb-4 border-b border-linea pb-4">
              <ValorLote total={valor} />
            </div>
          )}
          <dl className="flex justify-between gap-4 tabular-nums">
            {[
              { titulo: 'Facturas', valor: total },
              { titulo: 'PDF a renombrar', valor: datos.pdfs_a_renombrar },
              ...(datos.zips_a_generar !== null ? [{ titulo: 'ZIP a generar', valor: datos.zips_a_generar }] : []),
            ].map((c) => (
              <div key={c.titulo} className="flex flex-col-reverse">
                <dt className="text-sm text-gris">{c.titulo}</dt>
                <dd className="text-2xl leading-tight font-bold">{c.valor.toLocaleString('es-CO')}</dd>
              </div>
            ))}
          </dl>

          <div
            className="mt-4 flex h-2 overflow-hidden rounded-xs bg-falta-fuerte"
            role="img"
            aria-label={`${completas.length} de ${total} facturas completas`}
          >
            <span className="bg-accion" style={{ width: `${(completas.length / total) * 100}%` }} />
          </div>
          <p className="mt-1.5 text-sm">
            {completas.length === total ? (
              'Todas las facturas están completas'
            ) : (
              <>
                {completas.length.toLocaleString('es-CO')} de {total.toLocaleString('es-CO')} facturas completas
              </>
            )}
          </p>
        </div>
      )}

      {conteo && (
        <div className="border-b border-linea px-5 py-4">
          <h3 className="mb-1.5 font-semibold">Archivos por tipo</h3>
          <table className="w-full table-fixed text-center tabular-nums">
            <thead>
              <tr className="text-sm text-gris *:font-normal">
                {TIPOS.map((t) => (
                  <th key={t.clave} scope="col">{t.titulo}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {TIPOS.map((t) => (
                  <td key={t.clave} className={conteo[t.clave] === 0 ? 'text-gris' : 'font-semibold'}>
                    {conteo[t.clave].toLocaleString('es-CO')}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {estructura.length > 0 && (
        <div className="px-5 py-4">
          <h3 className="font-semibold">Así quedará la descarga</h3>
          <p className="mb-3 text-sm text-gris">
            {factura ? `Ejemplo con tu factura ${factura}.` : 'Ejemplo con una factura.'}
          </p>
          <EstructuraSalida lineas={factura ? conFactura(estructura, factura) : estructura} />
        </div>
      )}

      {datos && datos.ejemplos.length > 0 && (
        <div className="border-t border-linea px-5 py-4">
          <h3 className="mb-2 font-semibold">Así se renombrarán</h3>
          <ul className="nombre space-y-2 text-sm">
            {datos.ejemplos.map((e, i) => (
              <li key={`${i}-${e.antes}`}>
                <span className="text-gris">{e.antes}</span>
                <span className="sr-only"> pasa a </span>
                <span className="flex items-start gap-1.5">
                  <span className="mt-1 shrink-0 text-gris">
                    <IconFlecha size={12} />
                  </span>
                  <span className="font-semibold">{e.despues}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
