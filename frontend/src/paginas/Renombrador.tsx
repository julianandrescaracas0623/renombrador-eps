import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { EpsConfig, SolicitudPrevisualizacion } from '../api'
import {
  descargarResultado,
  eliminarResultado,
  obtenerEps,
  previsualizar,
  procesarArchivos,
  ResultadoExpirado,
} from '../api'
import { contarAvisos } from '../avisos'
import EditorMapeo from '../components/EditorMapeo'
import type { ParPrefijo } from '../components/EditorMapeo'
import EstructuraSalida from '../components/EstructuraSalida'
import Historial from '../components/Historial'
import ModalConfirmacion from '../components/ModalConfirmacion'
import PanelResultado from '../components/PanelResultado'
import PreRevision from '../components/PreRevision'
import type { EstadoPrevia } from '../components/PreRevision'
import SelectorEps from '../components/SelectorEps'
import SubidaArchivos, { LIMITE_BYTES } from '../components/SubidaArchivos'
import { descripcionEps, nombreCategoria } from '../eps'
import type { EntradaHistorial } from '../historial'
import { cargarHistorial, estaDisponible, formatearTamano, guardarHistorial, textoExpiracion } from '../historial'
import {
  IconCerrar,
  IconCheck,
  IconCheckCirculo,
  IconDownload,
  IconHistorial,
  IconSpinner,
  IconWarning,
} from '../icons'
import type { IndiceZip } from '../zipIndice'
import { claveArchivo, contarTipos, leerIndiceZip } from '../zipIndice'

type Estado = 'cargando' | 'listo' | 'procesando' | 'error-inicial'

function paresValidos(pares: ParPrefijo[]): ParPrefijo[] {
  return pares.filter((p) => p.origen.trim() && p.destino.trim())
}

function mapeoATexto(pares: ParPrefijo[]): string {
  return paresValidos(pares)
    .map((p) => `${p.origen.trim()}=${p.destino.trim()}`)
    .join('\n')
}

function objetoAMapeo(mapeo: Record<string, string>): ParPrefijo[] {
  const pares = Object.entries(mapeo ?? {}).map(([origen, destino]) => ({ origen, destino }))
  return pares.length > 0 ? pares : [{ origen: '', destino: '' }]
}

interface PasoProps {
  numero: number
  titulo: string
  completo: boolean
  id: string
  accion?: ReactNode
  children: ReactNode
}

/** Fila numerada del lote: hace de indicador de progreso sin ocupar espacio extra. */
function Paso({ numero, titulo, completo, id, accion, children }: PasoProps) {
  return (
    <div className="lote-paso" id={id}>
      <span className={`paso-numero ${completo ? 'completo' : ''}`} aria-hidden="true">
        {completo ? <IconCheck size={13} /> : numero}
      </span>
      <div className="lote-paso-cuerpo">
        <div className="lote-paso-cabecera">
          <h3 id={`${id}-titulo`}>
            {titulo}
            <span className="sr-only">{completo ? ' (listo)' : ' (pendiente)'}</span>
          </h3>
          {accion}
        </div>
        {children}
      </div>
    </div>
  )
}

interface Props {
  activa: boolean
}

export default function Renombrador({ activa }: Props) {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [epsList, setEpsList] = useState<EpsConfig[]>([])
  const [epsSeleccionada, setEpsSeleccionada] = useState('')
  const [mapeo, setMapeo] = useState<ParPrefijo[]>([])
  const [archivos, setArchivos] = useState<File[]>([])
  const [indices, setIndices] = useState<Record<string, IndiceZip>>({})
  const [previa, setPrevia] = useState<{ clave: string; estado: EstadoPrevia } | null>(null)
  const [historial, setHistorial] = useState<EntradaHistorial[]>(cargarHistorial)
  const [ultimoId, setUltimoId] = useState<string | null>(null)
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set())
  const [abierta, setAbierta] = useState<string | null>(null)
  const [historialVisible, setHistorialVisible] = useState(false)
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false)
  const [descargando, setDescargando] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const resultadoRef = useRef<HTMLHeadingElement>(null)
  const leyendo = useRef(new Set<string>())

  useEffect(() => guardarHistorial(historial), [historial])

  // Reevalúa cada minuto qué descargas siguen disponibles
  useEffect(() => {
    const intervalo = window.setInterval(() => setAhora(Date.now()), 60_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const cargarEps = useCallback(() => {
    obtenerEps()
      .then((lista) => {
        setEpsList(lista)
        if (lista.length > 0) {
          setEpsSeleccionada(lista[0].id)
          setMapeo(objetoAMapeo(lista[0].mapeo_default))
        }
        setEstado('listo')
      })
      .catch((err: Error) => {
        setError(err.message)
        setEstado('error-inicial')
      })
  }, [])

  useEffect(cargarEps, [cargarEps])

  function reintentar() {
    setEstado('cargando')
    setError(null)
    cargarEps()
  }

  // Tras procesar, el foco va al resultado para que se anuncie y se vea
  useEffect(() => {
    if (ultimoId) resultadoRef.current?.focus()
  }, [ultimoId])

  // Lee el índice de cada ZIP nuevo (solo el directorio central, sin descomprimir)
  useEffect(() => {
    for (const archivo of archivos) {
      const clave = claveArchivo(archivo)
      if (clave in indices || leyendo.current.has(clave)) continue
      leyendo.current.add(clave)
      void leerIndiceZip(archivo).then((indice) => {
        leyendo.current.delete(clave)
        setIndices((actual) => ({ ...actual, [clave]: indice }))
      })
    }
  }, [archivos, indices])

  const eps = epsList.find((e) => e.id === epsSeleccionada)
  const mapeoTexto = mapeoATexto(mapeo)
  const mapeoModificado = eps ? mapeoTexto !== mapeoATexto(objetoAMapeo(eps.mapeo_default)) : false
  const reglasActivas = paresValidos(mapeo).length
  const tamanoTotal = archivos.reduce((acc, a) => acc + a.size, 0)
  const procesando = estado === 'procesando'
  const ultimo = historial.find((e) => e.id === ultimoId) ?? null

  // Solicitud de pre-revisión: solo cuando todos los ZIP ya se leyeron
  const { solicitud, clavePrevia, ilegibles, conteoLocal } = useMemo(() => {
    const estados = archivos.map((archivo) => ({ archivo, indice: indices[claveArchivo(archivo)] }))
    const legibles = estados.filter((e) => e.indice?.estado === 'ok')
    const entradas = legibles.flatMap((e) => (e.indice?.estado === 'ok' ? e.indice.entradas : []))
    const listos = estados.length > 0 && estados.every((e) => e.indice)
    const cuerpo: SolicitudPrevisualizacion | null =
      listos && legibles.length > 0 && epsSeleccionada
        ? {
            eps_id: epsSeleccionada,
            mapeo: mapeoTexto,
            archivos: legibles.map((e) => ({
              nombre: e.archivo.name,
              entradas: e.indice?.estado === 'ok' ? e.indice.entradas : [],
            })),
          }
        : null

    return {
      solicitud: cuerpo,
      clavePrevia: cuerpo
        ? [epsSeleccionada, mapeoTexto, ...legibles.map((e) => claveArchivo(e.archivo))].join('\n')
        : null,
      ilegibles: estados.filter((e) => e.indice?.estado === 'error').map((e) => e.archivo.name),
      conteoLocal: entradas.length > 0 ? contarTipos(entradas) : null,
    }
  }, [archivos, indices, epsSeleccionada, mapeoTexto])

  // Pide la pre-revisión al servidor (con espera de 300 ms y cancelando la anterior)
  useEffect(() => {
    if (!solicitud || !clavePrevia) return
    const control = new AbortController()
    const espera = window.setTimeout(() => {
      previsualizar(solicitud, control.signal)
        .then((datos) => setPrevia({ clave: clavePrevia, estado: { tipo: 'ok', datos } }))
        .catch((err: unknown) => {
          if (control.signal.aborted) return
          const mensaje = err instanceof Error ? err.message : 'error desconocido'
          setPrevia({ clave: clavePrevia, estado: { tipo: 'error', mensaje, conteoLocal } })
        })
    }, 300)
    return () => {
      window.clearTimeout(espera)
      control.abort()
    }
  }, [solicitud, clavePrevia, conteoLocal])

  let estadoPrevia: EstadoPrevia | null = null
  if (archivos.length > 0) {
    if (previa && previa.clave === clavePrevia) estadoPrevia = previa.estado
    else if (clavePrevia || archivos.some((a) => !indices[claveArchivo(a)])) estadoPrevia = { tipo: 'cargando', conteoLocal }
  }

  function cambiarArchivos(lista: File[]) {
    setArchivos(lista)
    setError(null)
  }

  function seleccionarEps(id: string) {
    setEpsSeleccionada(id)
    setError(null)
    const nueva = epsList.find((e) => e.id === id)
    if (nueva) setMapeo(objetoAMapeo(nueva.mapeo_default))
  }

  async function procesar() {
    setError(null)

    if (archivos.length === 0) {
      setError('Agrega al menos un archivo ZIP para procesar.')
      return
    }
    if (tamanoTotal > LIMITE_BYTES) {
      setError('El lote supera 2,5 GB. Divídelo en varios lotes.')
      return
    }

    setEstado('procesando')

    try {
      const respuesta = await procesarArchivos(epsSeleccionada, mapeoTexto, archivos)
      const momento = Date.now()
      const entrada: EntradaHistorial = {
        id: respuesta.job_id,
        fecha: new Date(momento).toISOString(),
        expira: new Date(momento + respuesta.expira_en * 1000).toISOString(),
        eps: respuesta.eps,
        resumen: respuesta.resumen,
      }
      setHistorial((actual) => [entrada, ...actual])
      setUltimoId(entrada.id)
      setArchivos([])
      setAhora(momento)
      setEstado('listo')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.')
      setEstado('listo')
    }
  }

  async function descargar(entrada: EntradaHistorial, desdeHistorial: boolean) {
    const mostrarError = desdeHistorial ? setErrorHistorial : setError
    mostrarError(null)
    setDescargando(entrada.id)

    try {
      const { blob, nombre } = await descargarResultado(entrada.id)
      const url = URL.createObjectURL(blob)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = nombre
      enlace.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      if (err instanceof ResultadoExpirado) {
        setHistorial((actual) => actual.map((e) => (e.id === entrada.id ? { ...e, expirado: true } : e)))
      }
      mostrarError(err instanceof Error ? err.message : 'No se pudo descargar.')
    } finally {
      setDescargando(null)
    }
  }

  function abrirHistorial() {
    setErrorHistorial(null)
    setHistorialVisible(true)
  }

  function pedirEliminarSeleccionados() {
    if (seleccionados.size > 0) setConfirmandoEliminar(true)
  }

  function eliminarSeleccionados() {
    setConfirmandoEliminar(false)
    seleccionados.forEach((id) => void eliminarResultado(id))
    setHistorial((actual) => actual.filter((e) => !seleccionados.has(e.id)))
    setSeleccionados(new Set())
  }

  const cantidadEliminar = seleccionados.size
  const eliminaTodo = cantidadEliminar > 1 && cantidadEliminar === historial.length
  const cerrarHistorial = useCallback(() => setHistorialVisible(false), [])
  const avisosUltimo = ultimo ? contarAvisos(ultimo.resumen) : 0
  const ultimoDisponible = ultimo ? estaDisponible(ultimo, ahora) : false

  return (
    <section className="pagina" hidden={!activa} aria-labelledby="titulo-renombrador">
      <header className="pagina-encabezado">
        <div className="pagina-encabezado-texto">
          <h1 id="titulo-renombrador" tabIndex={-1}>
            Renombrador de soportes
          </h1>
          <p className="pagina-descripcion">
            Elige la aseguradora, sube los ZIP y descarga los soportes renombrados, listos para radicar.
          </p>
        </div>
        <button
          type="button"
          className="boton boton-secundario"
          onClick={abrirHistorial}
          aria-haspopup="dialog"
          aria-expanded={historialVisible}
        >
          <IconHistorial size={17} />
          Historial
          {historial.length > 0 && <span className="insignia">{historial.length}</span>}
        </button>
      </header>

      {estado === 'cargando' && (
        <div className="tarjeta estado-pagina" role="status">
          <IconSpinner size={24} />
          <p>Cargando aseguradoras…</p>
        </div>
      )}

      {estado === 'error-inicial' && (
        <div className="tarjeta estado-pagina estado-error" role="alert">
          <span className="estado-icono">
            <IconWarning size={22} />
          </span>
          <p className="estado-titulo">No se pudo conectar con el servidor</p>
          <p className="estado-texto">{error}</p>
          <button type="button" className="boton boton-primario" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}

      {(estado === 'listo' || estado === 'procesando') && (
        <div className="renombrador-grid">
          <div className="flujo">
            <section className="tarjeta lote" aria-labelledby="lote-titulo">
              <h2 id="lote-titulo" className="sr-only">
                Nuevo lote
              </h2>

              <Paso numero={1} titulo="Aseguradora" completo={Boolean(eps)} id="paso-aseguradora">
                <SelectorEps
                  epsList={epsList}
                  epsSeleccionada={epsSeleccionada}
                  onCambiar={seleccionarEps}
                  deshabilitado={procesando}
                />
              </Paso>

              <Paso numero={2} titulo="Reglas de renombrado" completo={reglasActivas > 0} id="paso-reglas">
                <EditorMapeo
                  pares={mapeo}
                  onCambiar={setMapeo}
                  modificado={mapeoModificado}
                  onRestablecer={() => eps && setMapeo(objetoAMapeo(eps.mapeo_default))}
                  deshabilitado={procesando}
                />
              </Paso>

              <Paso numero={3} titulo="Archivos del lote" completo={archivos.length > 0} id="paso-archivos">
                <SubidaArchivos
                  archivos={archivos}
                  onCambiar={cambiarArchivos}
                  deshabilitado={procesando}
                  indices={indices}
                />
              </Paso>
            </section>

            {ultimo && (
              <section className="tarjeta tarjeta-resultado" id="paso-resultado" aria-labelledby="resultado-titulo">
                <header className="resultado-encabezado">
                  <span className={`resultado-icono ${avisosUltimo > 0 ? 'con-avisos' : ''}`}>
                    {avisosUltimo > 0 ? <IconWarning size={20} /> : <IconCheckCirculo size={22} />}
                  </span>
                  <div className="resultado-titulos">
                    <h2 id="resultado-titulo" tabIndex={-1} ref={resultadoRef}>
                      Lote procesado · {ultimo.eps}
                    </h2>
                    <p>
                      {avisosUltimo > 0
                        ? 'Listo para descargar. Revisa las observaciones antes de radicar.'
                        : 'Listo para descargar y radicar.'}{' '}
                      {ultimoDisponible ? `La descarga ${textoExpiracion(ultimo, ahora)}.` : 'La descarga expiró.'}
                    </p>
                  </div>
                  <div className="resultado-acciones">
                    {ultimoDisponible && (
                      <button
                        type="button"
                        className="boton boton-primario"
                        onClick={() => void descargar(ultimo, false)}
                        disabled={descargando === ultimo.id}
                      >
                        {descargando === ultimo.id ? <IconSpinner size={17} /> : <IconDownload size={17} />}
                        Descargar ZIP
                      </button>
                    )}
                    <button
                      type="button"
                      className="boton-icono"
                      onClick={() => setUltimoId(null)}
                      aria-label="Ocultar resultado"
                      title="Ocultar (sigue en el historial)"
                    >
                      <IconCerrar size={17} />
                    </button>
                  </div>
                </header>
                <PanelResultado resumen={ultimo.resumen} />
              </section>
            )}
          </div>

          <aside className="resumen-lote" aria-labelledby="resumen-titulo">
            <div className="tarjeta resumen-tarjeta">
              <h2 id="resumen-titulo" className="resumen-titulo">
                Resumen del lote
              </h2>

              {eps && (
                <div className="resumen-eps">
                  <div className="resumen-eps-linea">
                    <p className="resumen-eps-nombre">{eps.nombre}</p>
                    <span className={`etiqueta-categoria etiqueta-${eps.categoria ?? 'eps'}`}>
                      {nombreCategoria(eps)}
                    </span>
                  </div>
                  <p className="resumen-eps-descripcion">{descripcionEps(eps)}</p>
                </div>
              )}

              {eps?.estructura && eps.estructura.length > 0 && (
                <details className="resumen-estructura" open={archivos.length === 0 ? true : undefined}>
                  <summary>Así quedará la descarga</summary>
                  <EstructuraSalida lineas={eps.estructura} />
                </details>
              )}

              {estadoPrevia && <PreRevision estado={estadoPrevia} ilegibles={ilegibles} />}

              <dl className="resumen-datos">
                <div>
                  <dt>Reglas</dt>
                  <dd>{reglasActivas}</dd>
                </div>
                <div>
                  <dt>ZIP</dt>
                  <dd>{archivos.length}</dd>
                </div>
                <div>
                  <dt>Tamaño</dt>
                  <dd>{archivos.length > 0 ? formatearTamano(tamanoTotal) : '—'}</dd>
                </div>
              </dl>

              {/* Pie fijo: el botón de procesar siempre visible aunque el resumen sea largo */}
              <div className="resumen-pie">
                {error && (
                  <p className="alerta alerta-error" role="alert">
                    <IconWarning size={16} />
                    <span>{error}</span>
                  </p>
                )}

                <button
                  type="button"
                  className="boton boton-primario boton-grande boton-bloque"
                  onClick={() => void procesar()}
                  disabled={procesando || !eps}
                  aria-describedby="procesar-ayuda"
                >
                  {procesando ? (
                    <>
                      <IconSpinner size={18} /> Procesando…
                    </>
                  ) : (
                    'Procesar y generar descarga'
                  )}
                </button>
                <p className="resumen-ayuda" id="procesar-ayuda" aria-live="polite">
                  {procesando
                    ? 'Subiendo y procesando los archivos. No cierres esta pestaña.'
                    : archivos.length === 0
                      ? 'Agrega al menos un ZIP para continuar.'
                      : 'El resultado se guarda en el historial durante 24 horas.'}
                </p>
                {procesando && <div className="barra-indeterminada" aria-hidden="true" />}
              </div>
            </div>
          </aside>
        </div>
      )}

      <Historial
        visible={historialVisible}
        onCerrar={cerrarHistorial}
        onEliminar={pedirEliminarSeleccionados}
        entradas={historial}
        seleccionados={seleccionados}
        abierta={abierta}
        descargando={descargando}
        onSeleccionar={setSeleccionados}
        onAbrir={setAbierta}
        onDescargar={(entrada) => void descargar(entrada, true)}
        error={errorHistorial}
        ahora={ahora}
      />

      <ModalConfirmacion
        abierto={confirmandoEliminar}
        titulo={eliminaTodo ? '¿Eliminar todo el historial?' : '¿Eliminar del historial?'}
        mensaje={`Se ${cantidadEliminar === 1 ? 'borrará 1 proceso' : `borrarán ${cantidadEliminar} procesos`} y sus descargas dejarán de estar disponibles. Esta acción no se puede deshacer.`}
        textoConfirmar={eliminaTodo ? 'Eliminar todo' : `Eliminar ${cantidadEliminar}`}
        onConfirmar={eliminarSeleccionados}
        onCancelar={() => setConfirmandoEliminar(false)}
        enfoqueAlternativo="historial-cerrar"
      />
    </section>
  )
}
