import { useEffect, useRef } from 'react'
import { contarAvisos } from '../avisos'
import { boton } from '../estilos'
import type { EntradaHistorial } from '../historial'
import { estaDisponible, formatoFecha, textoExpiracion } from '../historial'
import { IconCerrar } from '../icons'
import MensajeError from './MensajeError'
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
      <div
        className={`fixed inset-0 z-30 bg-black/40 transition-opacity ${visible ? '' : 'pointer-events-none opacity-0'}`}
        onClick={onCerrar}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-[min(36rem,100vw)] flex-col bg-hoja transition-[translate,visibility] duration-200 ${visible ? 'shadow-2xl' : 'invisible translate-x-full'}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby="historial-titulo"
        aria-hidden={!visible}
        inert={!visible}
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div>
            <h2 id="historial-titulo" className="text-xl font-bold">
              Historial
            </h2>
            <p className="text-gris">Cada descarga queda disponible durante 24 horas.</p>
          </div>
          <button
            ref={cerrarRef}
            id="historial-cerrar"
            type="button"
            className={boton.icono}
            onClick={onCerrar}
            aria-label="Cerrar historial"
          >
            <IconCerrar size={20} />
          </button>
        </header>

        {entradas.length > 0 && (
          <div className="flex h-11 items-center justify-between gap-4 border-y border-linea px-6">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="size-4"
                checked={todosSeleccionados}
                ref={(el) => {
                  if (el) el.indeterminate = algunoSeleccionado && !todosSeleccionados
                }}
                onChange={alternarTodos}
              />
              Seleccionar todo
            </label>
            {seleccionados.size > 0 && (
              <button
                type="button"
                className="font-semibold text-sobre-falta underline decoration-sobre-falta/40 underline-offset-4 hover:decoration-sobre-falta"
                onClick={onEliminar}
              >
                Eliminar {seleccionados.size}
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 pb-8">
          {error && visible && (
            <div className="mt-4">
              <MensajeError>{error}</MensajeError>
            </div>
          )}
          {entradas.length === 0 ? (
            <p className="border-t border-linea pt-5 text-gris">
              Aún no hay lotes. Los que proceses aparecerán aquí con su fecha y su descarga.
            </p>
          ) : (
            <ul>
              {entradas.map((entrada) => {
                const disponible = estaDisponible(entrada, ahora)
                const totalRenombrados = entrada.resumen.reduce((acc, r) => acc + (r.pdfs_renombrados ?? 0), 0)
                const avisos = contarAvisos(entrada.resumen)
                const estaAbierta = abierta === entrada.id
                const fecha = formatoFecha.format(new Date(entrada.fecha))

                return (
                  <li key={entrada.id} className="border-b border-linea py-4">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0"
                        checked={seleccionados.has(entrada.id)}
                        onChange={() => alternar(entrada.id)}
                        aria-label={`Seleccionar proceso de ${entrada.eps} del ${fecha}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="font-bold">{entrada.eps}</span>
                          <span className="text-gris tabular-nums">{fecha}</span>
                        </p>
                        <p className="text-gris">
                          {entrada.resumen.length} ZIP, {totalRenombrados} PDF renombrado
                          {totalRenombrados === 1 ? '' : 's'}
                          {avisos > 0 && (
                            <>
                              {', '}
                              <span className="rounded-xs bg-falta px-1 font-semibold text-sobre-falta">
                                {avisos} por revisar
                              </span>
                            </>
                          )}
                        </p>
                        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                          {disponible ? (
                            <button
                              type="button"
                              className={boton.texto}
                              onClick={() => onDescargar(entrada)}
                              disabled={descargando === entrada.id}
                            >
                              {descargando === entrada.id ? 'Descargando…' : 'Descargar ZIP'}
                            </button>
                          ) : (
                            <span className="text-gris">La descarga expiró</span>
                          )}
                          <button
                            type="button"
                            className={boton.texto}
                            onClick={() => onAbrir(estaAbierta ? null : entrada.id)}
                            aria-expanded={estaAbierta}
                            aria-controls={`historial-detalle-${entrada.id}`}
                          >
                            {estaAbierta ? 'Ocultar detalle' : 'Ver detalle'}
                          </button>
                          {disponible && <span className="ml-auto text-gris">{textoExpiracion(entrada, ahora)}</span>}
                        </p>
                      </div>
                    </div>

                    {estaAbierta && (
                      <div className="mt-5 pl-7" id={`historial-detalle-${entrada.id}`}>
                        <PanelResultado resumen={entrada.resumen} total={entrada.total} />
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
