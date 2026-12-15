import type { ConteoTipos, Previsualizacion } from '../api'
import { AVISOS } from '../avisos'
import { IconCheckCirculo, IconFlecha, IconSpinner, IconWarning } from '../icons'

export type EstadoPrevia =
  | { tipo: 'cargando'; conteoLocal: ConteoTipos | null }
  | { tipo: 'ok'; datos: Previsualizacion }
  | { tipo: 'error'; mensaje: string; conteoLocal: ConteoTipos | null }

interface Props {
  estado: EstadoPrevia
  /** Nombres de los ZIP cuyo índice no se pudo leer */
  ilegibles: string[]
}

const TIPOS: { clave: keyof ConteoTipos; etiqueta: string }[] = [
  { clave: 'pdf', etiqueta: 'PDF' },
  { clave: 'rips', etiqueta: 'RIPS' },
  { clave: 'cuv', etiqueta: 'CUV' },
  { clave: 'xml', etiqueta: 'XML' },
  { clave: 'otros', etiqueta: 'Otros' },
]

const MAX_INCOMPLETAS = 30

function Conteo({ conteo }: { conteo: ConteoTipos }) {
  return (
    <ul className="pre-tipos" aria-label="Archivos por tipo">
      {TIPOS.map(({ clave, etiqueta }) => (
        <li key={clave} className={conteo[clave] === 0 ? 'cero' : ''}>
          <span className="pre-tipos-valor">{conteo[clave].toLocaleString('es-CO')}</span>
          <span className="pre-tipos-etiqueta">{etiqueta}</span>
        </li>
      ))}
    </ul>
  )
}

/** Pre-revisión del lote antes de procesar: lo que el servidor detecta a partir del índice de los ZIP. */
export default function PreRevision({ estado, ilegibles }: Props) {
  const datos = estado.tipo === 'ok' ? estado.datos : null
  const conteo = datos?.conteo ?? (estado.tipo !== 'ok' ? estado.conteoLocal : null)

  const incompletas = datos ? datos.facturas.filter((f) => f.faltantes.length > 0) : []
  const completas = datos ? datos.facturas.length - incompletas.length : 0
  const total = datos ? Math.max(datos.facturas_totales, datos.facturas.length) : 0
  const avisos = datos
    ? AVISOS.map((a) => ({ ...a, lista: datos.avisos[a.campo as keyof typeof datos.avisos] ?? [] })).filter(
        (a) => a.lista.length > 0,
      )
    : []

  let anuncio = ''
  if (estado.tipo === 'cargando') anuncio = 'Analizando el lote…'
  else if (datos)
    anuncio = `${total} facturas detectadas, ${incompletas.length} incompletas, ${avisos.length} tipos de aviso.`

  return (
    <section className="prerevision" aria-labelledby="prerevision-titulo" aria-busy={estado.tipo === 'cargando'}>
      <header className="prerevision-encabezado">
        <h3 id="prerevision-titulo">Pre-revisión</h3>
        <span className="prerevision-etiqueta">Antes de procesar</span>
        {estado.tipo === 'cargando' && (
          <span className="prerevision-cargando">
            <IconSpinner size={13} /> Analizando…
          </span>
        )}
      </header>
      <p className="sr-only" role="status">
        {anuncio}
      </p>

      {ilegibles.length > 0 && (
        <p className="alerta alerta-error alerta-chica">
          <IconWarning size={14} />
          <span>
            No se pudo leer {ilegibles.length === 1 ? 'el ZIP' : `${ilegibles.length} ZIP`}{' '}
            <strong>{ilegibles.join(', ')}</strong>. Puede estar dañado; quedará fuera de la pre-revisión.
          </span>
        </p>
      )}

      {datos && (
        <dl className="pre-metricas">
          <div>
            <dt>Facturas</dt>
            <dd>{total.toLocaleString('es-CO')}</dd>
          </div>
          <div>
            <dt>PDF a renombrar</dt>
            <dd>{datos.pdfs_a_renombrar.toLocaleString('es-CO')}</dd>
          </div>
          {datos.zips_a_generar !== null && (
            <div>
              <dt>ZIP a generar</dt>
              <dd>{datos.zips_a_generar.toLocaleString('es-CO')}</dd>
            </div>
          )}
        </dl>
      )}

      {conteo && <Conteo conteo={conteo} />}

      {estado.tipo === 'error' && (
        <p className="nota nota-alerta">
          No se pudo hacer la pre-revisión ({estado.mensaje}). Igual puedes procesar el lote.
        </p>
      )}

      {datos && total > 0 && (
        <div className="pre-completitud">
          <div className="pre-completitud-texto">
            {incompletas.length === 0 ? (
              <span className="pre-ok">
                <IconCheckCirculo size={15} /> Todas las facturas están completas
              </span>
            ) : (
              <span>
                <strong>{completas.toLocaleString('es-CO')}</strong> de {total.toLocaleString('es-CO')} facturas
                completas
              </span>
            )}
          </div>
          <div
            className="medidor medidor-completitud"
            role="img"
            aria-label={`${completas} de ${total} facturas completas`}
          >
            <span style={{ width: `${total ? (completas / total) * 100 : 0}%` }} />
          </div>

          {incompletas.length > 0 && (
            <details className="pre-detalle" open={incompletas.length <= 4}>
              <summary>
                <IconWarning size={13} /> {incompletas.length} factura{incompletas.length === 1 ? '' : 's'} incompleta
                {incompletas.length === 1 ? '' : 's'}
              </summary>
              <ul className="pre-incompletas">
                {incompletas.slice(0, MAX_INCOMPLETAS).map((f, i) => (
                  <li key={`${i}-${f.factura}`}>
                    <code>{f.factura}</code>
                    <span className="pre-faltan">
                      falta{f.faltantes.length === 1 ? '' : 'n'} {f.faltantes.join(', ')}
                    </span>
                  </li>
                ))}
                {incompletas.length > MAX_INCOMPLETAS && (
                  <li className="pre-mas">y {incompletas.length - MAX_INCOMPLETAS} más…</li>
                )}
              </ul>
            </details>
          )}
        </div>
      )}

      {avisos.length > 0 && (
        <div className="pre-avisos">
          {avisos.map(({ campo, titulo, ayuda, lista }) => (
            <details key={campo} className="pre-aviso">
              <summary>
                <span className="pre-aviso-titulo">{titulo}</span>
                <span className="insignia insignia-alerta">{lista.length}</span>
              </summary>
              <p className="pre-aviso-ayuda">{ayuda}</p>
              <ul className="chips">
                {lista.slice(0, 60).map((x, i) => (
                  <li key={`${i}-${x}`} className="chip">
                    {x}
                  </li>
                ))}
                {lista.length > 60 && <li className="pre-mas">y {lista.length - 60} más…</li>}
              </ul>
            </details>
          ))}
        </div>
      )}

      {datos && datos.ejemplos.length > 0 && (
        <div className="pre-ejemplos">
          <h4>Así se renombrarán</h4>
          <ul>
            {datos.ejemplos.map((e, i) => (
              <li key={`${i}-${e.antes}`}>
                <code className="pre-antes" title={e.antes}>
                  {e.antes}
                </code>
                <IconFlecha size={12} />
                <code className="pre-despues" title={e.despues}>
                  {e.despues}
                </code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
