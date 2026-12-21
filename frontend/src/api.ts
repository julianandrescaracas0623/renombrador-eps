export type CategoriaEps = 'eps' | 'prepagada'

export type ModoSalida = 'unico' | 'soporte_rips' | 'carpetas' | 'zip_por_factura' | 'coomeva' | 'sura'

export interface EpsConfig {
  id: string
  nombre: string
  /** Agrupa las aseguradoras en la interfaz. Puede faltar si el servidor es antiguo. */
  categoria?: CategoriaEps
  /** Una línea que explica qué entrega el resultado. */
  descripcion?: string
  /** Líneas del árbol de salida; la indentación (2 espacios) marca el nivel. */
  estructura?: string[]
  modo_salida: ModoSalida | (string & {})
  mapeo_default: Record<string, string>
}

/**
 * Resumen por ZIP subido. Casi todo es opcional: depende de la aseguradora y
 * las entradas viejas del historial (localStorage) pueden no traer los campos nuevos.
 */
export interface ResumenArchivo {
  archivo: string
  pdfs_totales: number
  pdfs_renombrados: number
  epi_omitidos: boolean
  conflictos_duplicados?: number
  soporte_archivos?: number
  rips_archivos?: number
  cuv_archivos?: number
  archivos_renombrados?: number
  /** Coomeva y Sura: XML u otros archivos que el portal no recibe. */
  archivos_omitidos?: number
  facturas_sin_cuv?: string[]
  facturas_sin_rips?: string[]
  facturas_sin_fev?: string[]
  facturas_sin_soportes?: string[]
  facturas_sin_xml?: string[]
  /** Coomeva: ZIP por factura de más de 1 GB (el portal los rechaza). */
  zips_excedidos?: string[]
  /** Coomeva: PDF de más de 100 MB (el portal los rechaza). */
  pdfs_excedidos?: string[]
  /** Coomeva: PDF cuyo nombre no sigue TIPO_NIT_FACTURA(_CC123).pdf. */
  pdfs_mal_nombrados?: string[]
  /** Sura: facturas con archivos repetidos (venían en más de un ZIP). */
  facturas_duplicadas?: string[]
  /** Sura: "FACTURA: motivo" de los CUV no aprobados o de otra factura. */
  cuv_invalidos?: string[]
  facturas_totales?: number
  /** ZIP por factura generados (Seguros Bolívar, Coomeva, Sura). */
  zips_generados?: number
  xml_omitidos?: number
  soportes_por_factura?: Record<string, number>
}

export interface ProcesarResponse {
  job_id: string
  eps: string
  resumen: ResumenArchivo[]
  expira_en: number
}

export interface ApiError {
  error: string
}

async function manejarError(res: Response): Promise<never> {
  let mensaje = `Error ${res.status}`

  try {
    const data = (await res.json()) as ApiError
    if (data.error) mensaje = data.error
  } catch {
    // respuesta sin cuerpo JSON, se conserva el mensaje genérico
  }

  throw new Error(mensaje)
}

export async function obtenerEps(): Promise<EpsConfig[]> {
  const res = await fetch('/api/eps')
  if (!res.ok) return manejarError(res)
  return res.json()
}

export async function procesarArchivos(
  epsId: string,
  mapeoTexto: string,
  archivos: File[],
): Promise<ProcesarResponse> {
  const form = new FormData()
  form.append('eps_id', epsId)
  form.append('mapeo', mapeoTexto)
  archivos.forEach((archivo) => form.append('archivos', archivo))

  const res = await fetch('/api/procesar', { method: 'POST', body: form })
  if (!res.ok) return manejarError(res)
  return res.json()
}

export class ResultadoExpirado extends Error {}

export async function descargarResultado(jobId: string): Promise<void> {
  // Solo se comprueba que exista (HEAD no trae el cuerpo); la descarga la hace el
  // navegador directamente, con su barra de progreso y sin cargar el ZIP en memoria.
  // Antes se bajaba entero con fetch() a un Blob: con lotes grandes o conexiones lentas
  // el botón se quedaba "cargando" minutos sin ninguna señal de avance.
  const url = `/api/descargar/${jobId}`
  const res = await fetch(url, { method: 'HEAD' })
  if (res.status === 404) throw new ResultadoExpirado('El resultado ya no está disponible en el servidor.')
  if (!res.ok) return manejarError(res)

  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = ''
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
}

export async function eliminarResultado(jobId: string): Promise<void> {
  // Si falla no importa: el servidor lo borra solo al expirar
  await fetch(`/api/resultados/${jobId}`, { method: 'DELETE' }).catch(() => undefined)
}

export interface ConteoTipos {
  pdf: number
  rips: number
  cuv: number
  xml: number
  otros: number
}

export type CampoAvisoPrevio =
  | 'facturas_sin_fev'
  | 'facturas_sin_rips'
  | 'facturas_sin_cuv'
  | 'facturas_sin_xml'
  | 'facturas_sin_soportes'
  | 'facturas_duplicadas'
  | 'pdfs_mal_nombrados'
  | 'pdfs_excedidos'

/** Pre-revisión del lote (antes de procesar), calculada con el índice de los ZIP. */
export interface Previsualizacion {
  facturas_totales: number
  conteo: ConteoTipos
  pdfs_a_renombrar: number
  ejemplos: { antes: string; despues: string }[]
  zips_a_generar: number | null
  facturas: { factura: string; pdf: number; rips: number; cuv: number; xml: number; faltantes: string[] }[]
  avisos: Partial<Record<CampoAvisoPrevio, string[]>>
}

export interface SolicitudPrevisualizacion {
  eps_id: string
  mapeo: string
  archivos: { nombre: string; entradas: { ruta: string; tamano: number }[] }[]
}

export async function previsualizar(
  solicitud: SolicitudPrevisualizacion,
  signal?: AbortSignal,
): Promise<Previsualizacion> {
  const res = await fetch('/api/previsualizar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(solicitud),
    signal,
  })
  if (!res.ok) return manejarError(res)
  return res.json()
}
