import type { EpsConfig } from './api'

// Respaldo por si el servidor aún no envía "descripcion"
const DESCRIPCION_MODO: Record<string, string> = {
  unico: 'Un solo ZIP con los PDF renombrados.',
  carpetas: 'Un ZIP con las carpetas soportes, rips y cuv (sin XML).',
  soporte_rips: 'Sop.zip y Rips.zip, con una carpeta por factura.',
  zip_por_factura: 'Un ZIP por factura dentro de una carpeta.',
  coomeva: 'Un ZIP por factura con los PDF; los RIPS JSON y el CUV van aparte en RIPS_COOMEVA/.',
  sura: 'Una carpeta por cada paso del portal; las facturas incompletas quedan en PENDIENTES/.',
}

export function descripcionEps(eps: EpsConfig): string {
  return eps.descripcion ?? DESCRIPCION_MODO[eps.modo_salida] ?? ''
}

export function nombreCategoria(eps: EpsConfig): string {
  return eps.categoria === 'prepagada' ? 'Medicina prepagada' : 'EPS'
}
