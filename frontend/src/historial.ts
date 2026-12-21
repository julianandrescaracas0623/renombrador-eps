import type { ResumenArchivo } from './api'
import type { TotalLote } from './valores'

export interface EntradaHistorial {
  id: string
  fecha: string
  expira: string
  eps: string
  resumen: ResumenArchivo[]
  /** Valor del lote, leído de los XML antes de procesar */
  total?: TotalLote
  expirado?: boolean
}

const CLAVE_HISTORIAL = 'historial'

export function cargarHistorial(): EntradaHistorial[] {
  try {
    const guardado = localStorage.getItem(CLAVE_HISTORIAL)
    const lista: unknown = guardado ? JSON.parse(guardado) : []
    if (!Array.isArray(lista)) return []
    // Entradas antiguas o corruptas: se descartan las que no tienen lo mínimo.
    // Una fecha inválida haría fallar Intl.DateTimeFormat.format y tumbaría toda la app.
    return (lista as EntradaHistorial[])
      .filter(
        (e) =>
          e &&
          typeof e.id === 'string' &&
          Array.isArray(e.resumen) &&
          typeof e.fecha === 'string' &&
          !Number.isNaN(new Date(e.fecha).getTime()),
      )
      .map((e) => ({
        ...e,
        eps: typeof e.eps === 'string' ? e.eps : 'Aseguradora',
        resumen: e.resumen.filter((r) => r && typeof r === 'object'),
      }))
  } catch {
    return []
  }
}

export function guardarHistorial(historial: EntradaHistorial[]): void {
  try {
    localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(historial))
  } catch {
    // localStorage no disponible o lleno: el historial solo dura la sesión
  }
}

export function estaDisponible(entrada: EntradaHistorial, ahora = Date.now()): boolean {
  return !entrada.expirado && new Date(entrada.expira).getTime() > ahora
}

/** Texto corto del tiempo restante de descarga, ej. "expira en 5 h". */
export function textoExpiracion(entrada: EntradaHistorial, ahora = Date.now()): string {
  const restante = new Date(entrada.expira).getTime() - ahora
  const horas = Math.floor(restante / 3_600_000)
  if (horas >= 1) return `expira en ${horas} h`
  const minutos = Math.max(1, Math.floor(restante / 60_000))
  return `expira en ${minutos} min`
}

export const formatoFecha = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function formatearTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} MB`
  return `${(bytes / 1024 ** 3).toFixed(2).replace('.', ',')} GB`
}
