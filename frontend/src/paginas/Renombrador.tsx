import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { createPortal } from 'react-dom'
import type { EpsConfig, SolicitudPrevisualizacion } from '../api'
import {
  descargarResultado,
  eliminarResultado,
  obtenerEps,
  previsualizar,
  procesarArchivos,
  ResultadoExpirado,
} from '../api'
import { contarAvisos, problemas } from '../avisos'
import EditorMapeo from '../components/EditorMapeo'
import type { ParPrefijo } from '../components/EditorMapeo'
import Historial from '../components/Historial'
import ListaZip from '../components/ListaZip'
import MensajeError from '../components/MensajeError'
import ModalConfirmacion from '../components/ModalConfirmacion'
import PanelResultado from '../components/PanelResultado'
import Planilla from '../components/Planilla'
import Sello from '../components/Sello'
import SelectorEps from '../components/SelectorEps'
import VistaPrevia from '../components/VistaPrevia'
import type { EstadoPrevia } from '../components/VistaPrevia'
import ZonaSubida from '../components/ZonaSubida'
import { descripcionEps } from '../eps'
import { boton } from '../estilos'
import type { EntradaHistorial } from '../historial'
import { cargarHistorial, estaDisponible, guardarHistorial, textoExpiracion } from '../historial'
import { IconSpinner } from '../icons'
import { agregarZips, LIMITE_BYTES } from '../subida'
import type { IndiceZip } from '../zipIndice'
import type { ValorFactura } from '../valores'
import { calcularTotal, leerValores } from '../valores'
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

interface Props {
  activa: boolean
  /** Espacio de la barra superior para las acciones de esta página */
  barra: HTMLElement | null
}

export default function Renombrador({ activa, barra }: Props) {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [epsList, setEpsList] = useState<EpsConfig[]>([])
  const [epsSeleccionada, setEpsSeleccionada] = useState('')
  const [mapeo, setMapeo] = useState<ParPrefijo[]>([])
  const [archivos, setArchivos] = useState<File[]>([])
  const [indices, setIndices] = useState<Record<string, IndiceZip>>({})
  // Valor de cada factura, leído del XML de cada ZIP (por claveArchivo)
  const [valores, setValores] = useState<Record<string, Record<string, ValorFactura>>>({})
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
  const inputRef = useRef<HTMLInputElement>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const [nota, setNota] = useState<string | null>(null)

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
        void leerValores(archivo, indice).then((v) => setValores((actual) => ({ ...actual, [clave]: v })))
      })
    }
  }, [archivos, indices])

  const eps = epsList.find((e) => e.id === epsSeleccionada)
  const mapeoTexto = mapeoATexto(mapeo)
  const mapeoModificado = eps ? mapeoTexto !== mapeoATexto(objetoAMapeo(eps.mapeo_default)) : false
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
              entradas: e.indice?.estado === 'ok' ? e.indice.entradas.map(({ ruta, tamano }) => ({ ruta, tamano })) : [],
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

  // Valor del lote según los XML, separando las facturas completas de las que les falta algo
  const valoresListos = archivos.every(
    (a) => claveArchivo(a) in valores || indices[claveArchivo(a)]?.estado === 'error',
  )
  const valoresLote = useMemo(
    () => Object.assign({}, ...archivos.map((a) => valores[claveArchivo(a)] ?? {})) as Record<string, ValorFactura>,
    [archivos, valores],
  )
  const datosTotal = estadoPrevia?.tipo === 'ok' ? estadoPrevia.datos : null
  const totalLote =
    datosTotal && valoresListos
      ? calcularTotal(
          datosTotal.facturas.map((f) => ({ factura: f.factura, incompleta: Boolean(problemas(f, datosTotal)) })),
          valoresLote,
        )
      : null

  function cambiarArchivos(lista: File[]) {
    setArchivos(lista)
    setError(null)
    setNota(null)
  }

  function agregar(lista: FileList | null) {
    if (!lista || procesando) return
    const resultado = agregarZips(archivos, Array.from(lista))
    cambiarArchivos(resultado.archivos)
    setNota(resultado.nota)
  }

  /** Toda la hoja recibe los ZIP que se sueltan encima. */
  const soltar = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      if (!procesando && e.dataTransfer.types.includes('Files')) setArrastrando(true)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastrando(false)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      setArrastrando(false)
      agregar(e.dataTransfer.files)
    },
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
        ...(totalLote ? { total: totalLote } : {}),
      }
      setHistorial((actual) => [entrada, ...actual])
      setUltimoId(entrada.id)
      setArchivos([])
      setNota(null)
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
      await descargarResultado(entrada.id)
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

  const datosPrevia = estadoPrevia?.tipo === 'ok' ? estadoPrevia.datos : null
  const totalFacturas = datosPrevia?.facturas.length ?? 0
  const porCompletar = datosPrevia ? datosPrevia.facturas.filter((f) => problemas(f, datosPrevia)).length : 0
  const excede = tamanoTotal > LIMITE_BYTES

  let estadoLote = ''
  if (procesando) estadoLote = 'Subiendo y renombrando los archivos. No cierres esta pestaña.'
  else if (archivos.length === 0) estadoLote = eps ? descripcionEps(eps) : ''
  else if (estadoPrevia?.tipo === 'cargando') estadoLote = 'Revisando los ZIP…'
  else if (datosPrevia)
    estadoLote = `${totalFacturas.toLocaleString('es-CO')} factura${totalFacturas === 1 ? '' : 's'}, ${
      porCompletar === 0 ? 'todas completas' : `${porCompletar.toLocaleString('es-CO')} por completar`
    }`

  return (
    <section hidden={!activa} aria-labelledby="titulo-renombrador" className="flex flex-1 flex-col">
      {activa &&
        barra &&
        createPortal(
          <button
            type="button"
            className="h-9 rounded-sm px-3 font-semibold text-white/85 transition-colors hover:bg-white/12 hover:text-white"
            onClick={abrirHistorial}
            aria-haspopup="dialog"
            aria-expanded={historialVisible}
          >
            Historial{historial.length > 0 && ` (${historial.length})`}
          </button>,
          barra,
        )}

      {estado === 'cargando' && (
        <p className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-4 py-16 text-gris lg:px-8" role="status">
          <IconSpinner size={18} /> Cargando aseguradoras…
        </p>
      )}

      {estado === 'error-inicial' && (
        <div className="mx-auto w-full max-w-[100rem] px-4 py-16 lg:px-8" role="alert">
          <p className="text-2xl font-bold">No se pudo conectar con el servidor</p>
          <p className="mt-2 mb-6 text-gris">{error}</p>
          <button type="button" className={boton.primario} onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}

      {(estado === 'listo' || procesando) && (
        <div className="mx-auto grid w-full max-w-[100rem] flex-1 content-start items-start gap-y-5 px-4 py-6 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:px-8 xl:grid-cols-[15.5rem_minmax(0,1fr)_21.5rem]">
          <aside className="space-y-8 lg:pt-5" aria-label="Aseguradora y reglas">
            <SelectorEps
              epsList={epsList}
              epsSeleccionada={epsSeleccionada}
              onCambiar={seleccionarEps}
              deshabilitado={procesando}
            />
            <div className="lg:pr-5 lg:pl-3">
              <EditorMapeo
                pares={mapeo}
                onCambiar={setMapeo}
                modificado={mapeoModificado}
                onRestablecer={() => eps && setMapeo(objetoAMapeo(eps.mapeo_default))}
                deshabilitado={procesando}
              />
            </div>
          </aside>

          <div className="flex min-w-0 flex-col gap-5">
            <div
              className={`relative flex flex-col rounded-md bg-hoja ${ultimo ? '' : 'lg:min-h-[27rem]'} ${arrastrando ? 'after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-md after:border-3 after:border-dashed after:border-accion after:bg-accion/10' : ''}`}
              {...soltar}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".zip,application/zip"
                multiple
                hidden
                onChange={(e) => {
                  agregar(e.target.files)
                  // Se reinicia para que volver a elegir el mismo ZIP dispare onChange
                  e.target.value = ''
                }}
              />

              {/* Encabezado fijo: el botón de renombrar siempre a la vista aunque la planilla sea larga */}
              <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-t-md border-b border-linea bg-hoja px-5 py-4 lg:px-7">
                <div className="min-w-0 flex-1 basis-64">
                  <h1
                    id="titulo-renombrador"
                    tabIndex={-1}
                    className="text-2xl leading-tight font-bold focus:outline-none"
                  >
                    {eps ? `Soportes para ${eps.nombre}` : 'Cuentas médicas listas para radicar'}
                  </h1>
                  <p className="mt-1 max-w-[75ch] text-gris tabular-nums" role="status">
                    {estadoLote}
                  </p>
                </div>

                {archivos.length > 0 && (
                  <button
                    type="button"
                    className={boton.primario}
                    onClick={() => void procesar()}
                    disabled={procesando || !eps || excede}
                  >
                    {procesando && <IconSpinner size={17} />}
                    {procesando ? 'Renombrando…' : 'Renombrar lote'}
                  </button>
                )}

                {procesando && (
                  <div className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden="true">
                    <div className="h-full w-1/3 animate-avance bg-accion" />
                  </div>
                )}
              </header>

              <div className="flex flex-1 flex-col gap-6 px-5 py-5 lg:px-7">
                {error && <MensajeError>{error}</MensajeError>}
                {excede && !error && (
                  <MensajeError>El lote supera 2,5 GB. Quita algunos ZIP y procésalos en otro lote.</MensajeError>
                )}
                {ilegibles.length > 0 && (
                  <MensajeError>
                    No se pudo leer {ilegibles.join(', ')}. Puede estar dañado: quítalo o descárgalo de nuevo.
                  </MensajeError>
                )}

                <div className={archivos.length === 0 ? 'flex flex-1 flex-col' : ''}>
                  <ZonaSubida
                    onElegir={() => inputRef.current?.click()}
                    deshabilitado={procesando}
                    compacta={archivos.length > 0}
                  />
                  {nota && (
                    <p className="mt-2 text-gris" role="status">
                      {nota}
                    </p>
                  )}
                </div>

                {datosPrevia && <Planilla datos={datosPrevia} valores={valoresListos ? valoresLote : null} />}
                {archivos.length > 0 && (
                  <ListaZip
                    archivos={archivos}
                    onCambiar={cambiarArchivos}
                    deshabilitado={procesando}
                    indices={indices}
                  />
                )}
              </div>
            </div>

            {/* Recién procesado va arriba; si ya hay otro lote en curso, debajo */}
            {ultimo && (
              <section
                className={`rounded-md bg-hoja px-5 py-6 lg:px-7 ${archivos.length === 0 ? '-order-1' : ''}`}
                aria-labelledby="resultado-titulo"
              >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-6">
                  <div className="flex-1 basis-72">
                    <h2
                      id="resultado-titulo"
                      tabIndex={-1}
                      ref={resultadoRef}
                      className="text-2xl leading-tight font-bold focus:outline-none"
                    >
                      Lote renombrado
                    </h2>
                    <p className="mt-1 mb-5 max-w-[60ch] text-gris">
                      {avisosUltimo > 0
                        ? 'Revisa las observaciones antes de radicar.'
                        : 'Los archivos están listos para radicar.'}{' '}
                      {ultimoDisponible
                        ? `La descarga ${textoExpiracion(ultimo, ahora)} y queda en el historial.`
                        : 'La descarga expiró.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      {ultimoDisponible && (
                        <button
                          type="button"
                          className={boton.primario}
                          onClick={() => void descargar(ultimo, false)}
                          disabled={descargando === ultimo.id}
                        >
                          {descargando === ultimo.id && <IconSpinner size={17} />}
                          Descargar ZIP
                        </button>
                      )}
                      <button type="button" className={boton.secundario} onClick={() => setUltimoId(null)}>
                        Ocultar resultado
                      </button>
                    </div>
                  </div>
                  <Sello
                    titulo={avisosUltimo > 0 ? 'Con pendientes' : 'Listo para radicar'}
                    eps={ultimo.eps}
                    fecha={ultimo.fecha}
                    conPendientes={avisosUltimo > 0}
                  />
                </div>
                <PanelResultado resumen={ultimo.resumen} total={ultimo.total} />
              </section>
            )}
          </div>

          {eps && (
            <aside
              className="lg:col-start-2 xl:sticky xl:top-5 xl:col-start-3 xl:pl-5"
              aria-label="Vista previa del lote"
            >
              <VistaPrevia eps={eps} estado={estadoPrevia} total={totalLote} />
            </aside>
          )}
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
