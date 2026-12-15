import { useEffect, useRef } from 'react'
import { contarAvisos } from '../avisos'
import type { EntradaHistorial } from '../historial'
import { estaDisponible, formatoFecha, textoExpiracion } from '../historial'
import { IconCerrar, IconChevron, IconDownload, IconHistorial, IconSpinner, IconTrash, IconWarning } from '../icons'
import PanelResultado from './PanelResultado'

interface Props {
  visible: boolean
  onCerrar: () => void
  entradas: EntradaHistorial[]
  seleccionados: Set<string>
  abierta: string | null
  descargando: string | null
  onSeleccionar: (seleccionados: Set<string>) => void
  onAbrir: (id: string | null) => void
  onDescargar: (entrada: EntradaHistorial) => void
  onEliminar: () => void
  /** Error de una descarga iniciada desde el historial */
  error?: string | null
  /** Marca de tiempo que se refresca cada minuto para reevaluar la expiración */
  ahora: number
}

export default function Historial({
  visible,
  onCerrar,
  entradas,
  seleccionados,
  abierta,
  descargando,
  onSeleccionar,
  onAbrir,
  onDescargar,
  onEliminar,
  error,
  ahora,
}: Props) {
  const cerrarRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!visible) return

    // Al abrir, el foco pasa al panel; al cerrar vuelve a donde estaba
    const previo = document.activeElement as HTMLElement | null
    cerrarRef.current?.focus()

    function alPresionarTecla(e: KeyboardEvent) {
      // Si hay un <dialog> modal abierto, Esc es suyo
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onCerrar()
    }

    window.addEventListener('keydown', alPresionarTecla)
    return () => {
      window.removeEventListener('keydown', alPresionarTecla)
      previo?.focus?.()
    }
  }, [visible, onCerrar])

  const todosSeleccionados = entradas.length > 0 && entradas.every((e) => seleccionados.has(e.id))
  const algunoSeleccionado = entradas.some((e) => seleccionados.has(e.id))

  function alternarTodos() {
    onSeleccionar(todosSeleccionados ? new Set() : new Set(entradas.map((e) => e.id)))
  }

  function alternar(id: string) {
    const nuevos = new Set(seleccionados)
    if (nuevos.has(id)) nuevos.delete(id)
    else nuevos.add(id)
    onSeleccionar(nuevos)
  }

  return (
    <>
      <div className={`cajon-fondo ${visible ? 'visible' : ''}`} onClick={onCerrar} aria-hidden="true" />
      <aside
        className={`cajon ${visible ? 'visible' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby="historial-titulo"
        aria-hidden={!visible}
        inert={!visible}
      >
        <header className="cajon-encabezado">
          <div>
            <h2 id="historial-titulo">Historial de procesos</h2>
            <p className="cajon-subtitulo">Las descargas están disponibles durante 24 horas.</p>
          </div>
          <button
            ref={cerrarRef}
            id="historial-cerrar"
            type="button"
            className="boton-icono"
            onClick={onCerrar}
            aria-label="Cerrar historial"
          >
            <IconCerrar size={18} />
          </button>
        </header>

        {entradas.length > 0 && (
          <div className="cajon-barra">
            <label className="casilla">
              <input
                type="checkbox"
                checked={todosSeleccionados}
                ref={(el) => {
                  if (el) el.indeterminate = algunoSeleccionado && !todosSeleccionados
                }}
                onChange={alternarTodos}
              />
              Seleccionar todo
            </label>
            <button
              type="button"
              className="boton boton-peligro-suave boton-chico"
              onClick={onEliminar}
              disabled={seleccionados.size === 0}
            >
              <IconTrash size={15} />
              Eliminar{seleccionados.size > 0 ? ` (${seleccionados.size})` : ''}
            </button>
          </div>
        )}

        <div className="cajon-cuerpo">
          {error && visible && (
            <p className="alerta alerta-error" role="alert">
              <IconWarning size={16} />
              <span>{error}</span>
            </p>
          )}
          {entradas.length === 0 ? (
            <div className="vacio">
              <span className="vacio-icono">
                <IconHistorial size={22} />
              </span>
              <p className="vacio-titulo">Aún no hay procesos</p>
              <p className="vacio-texto">Cada lote que proceses aparecerá aquí con su fecha, hora y resumen.</p>
            </div>
          ) : (
            <ul className="historial-lista">
              {entradas.map((entrada) => {
                const disponible = estaDisponible(entrada, ahora)
                const totalRenombrados = entrada.resumen.reduce((acc, r) => acc + (r.pdfs_renombrados ?? 0), 0)
                const avisos = contarAvisos(entrada.resumen)
                const estaAbierta = abierta === entrada.id
                const fecha = formatoFecha.format(new Date(entrada.fecha))
                const seleccionado = seleccionados.has(entrada.id)

                return (
                  <li key={entrada.id} className={`historial-item ${seleccionado ? 'seleccionado' : ''}`}>
                    <div className="historial-fila">
                      <input
                        type="checkbox"
                        className="historial-casilla"
                        checked={seleccionado}
                        onChange={() => alternar(entrada.id)}
                        aria-label={`Seleccionar proceso de ${entrada.eps} del ${fecha}`}
                      />

                      <button
                        type="button"
                        className="historial-info"
                        onClick={() => onAbrir(estaAbierta ? null : entrada.id)}
                        aria-expanded={estaAbierta}
                        aria-controls={`historial-detalle-${entrada.id}`}
                      >
                        <span className="historial-linea">
                          <span className="historial-eps">{entrada.eps}</span>
                          {avisos > 0 && (
                            <span
                              className="insignia insignia-alerta"
                              title={`${avisos} observaciones: hay facturas con documentos faltantes`}
                            >
                              <IconWarning size={12} /> {avisos}
                              <span className="sr-only"> observaciones</span>
                            </span>
                          )}
                        </span>
                        <span className="historial-fecha">{fecha}</span>
                        <span className="historial-meta">
                          {entrada.resumen.length} ZIP · {totalRenombrados} renombrado
                          {totalRenombrados === 1 ? '' : 's'} ·{' '}
                          <span className={disponible ? 'estado-disponible' : 'estado-expirado'}>
                            {disponible ? textoExpiracion(entrada, ahora) : 'descarga expirada'}
                          </span>
                        </span>
                      </button>

                      <span className={`historial-chevron ${estaAbierta ? 'abierto' : ''}`} aria-hidden="true">
                        <IconChevron size={16} />
                      </span>
                    </div>

                    {disponible && (
                      <button
                        type="button"
                        className="boton boton-secundario boton-chico historial-descargar"
                        onClick={() => onDescargar(entrada)}
                        disabled={descargando === entrada.id}
                      >
                        {descargando === entrada.id ? <IconSpinner size={15} /> : <IconDownload size={15} />}
                        Descargar ZIP
                      </button>
                    )}

                    {estaAbierta && (
                      <div className="historial-detalle" id={`historial-detalle-${entrada.id}`}>
                        <PanelResultado resumen={entrada.resumen} compacto />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  )
}
