import type { EntradaZip, IndiceZip } from './zipIndice'
import { leerTextoEntrada } from './zipIndice'

/** Valores de una factura electrónica, tal como los trae su XML. */
export interface ValorFactura {
  /** Lo que se le cobra a la aseguradora (PayableAmount) */
  valor: number
  /** Copagos o pagos compartidos que ya pagó el paciente (PrepaidAmount) */
  compartido: number
}

const MAX_XML = 5 * 1024 * 1024

/** 'SI34290.xml' o 'FEV_900472731_SI34290.xml' pasan a 'SI34290'. */
export function facturaDeRuta(ruta: string): string {
  const nombre = (ruta.split('/').pop() ?? '').replace(/\.xml$/i, '')
  return (nombre.split('_').pop() ?? nombre).toUpperCase()
}

function monto(bloque: string, campo: string): number | null {
  const m = new RegExp(`<cbc:${campo}[^>]*>\\s*([\\d.]+)\\s*<`).exec(bloque)
  return m ? Number(m[1]) : null
}

/** Lee los totales de la factura; null si el XML no es una factura que se entienda. */
export function leerValorXml(texto: string): ValorFactura | null {
  // En el AttachedDocument de la DIAN la factura viene dentro de un CDATA o escapada
  const xml = texto.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  const bloques = [...xml.matchAll(/<cac:LegalMonetaryTotal>([\s\S]*?)<\/cac:LegalMonetaryTotal>/g)]
  const bloque = bloques.at(-1)?.[1]
  if (!bloque) return null
  const valor = monto(bloque, 'PayableAmount')
  if (valor === null || Number.isNaN(valor)) return null
  return { valor, compartido: monto(bloque, 'PrepaidAmount') ?? 0 }
}

/** Valores de las facturas de un ZIP, leyendo solo sus XML. */
export async function leerValores(archivo: File, indice: IndiceZip): Promise<Record<string, ValorFactura>> {
  if (indice.estado !== 'ok') return {}
  const xmls = indice.entradas.filter((e: EntradaZip) => /\.xml$/i.test(e.ruta) && e.tamano < MAX_XML)
  const valores: Record<string, ValorFactura> = {}
  for (const entrada of xmls) {
    try {
      const valor = leerValorXml(await leerTextoEntrada(archivo, entrada))
      if (valor) valores[facturaDeRuta(entrada.ruta)] = valor
    } catch {
      // Un XML que no se puede leer solo deja esa factura sin valor
    }
  }
  return valores
}

export const formatoPesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

export interface TotalLote {
  /** Suma de las facturas completas, las que se pueden radicar */
  aRadicar: number
  completas: number
  /** Suma de las facturas a las que les falta algo */
  porCompletar: number
  incompletas: number
  /** Facturas sin XML legible: no suman */
  sinValor: number
  compartido: number
}

export function calcularTotal(
  facturas: { factura: string; incompleta: boolean }[],
  valores: Record<string, ValorFactura>,
): TotalLote {
  const total: TotalLote = {
    aRadicar: 0,
    completas: 0,
    porCompletar: 0,
    incompletas: 0,
    sinValor: 0,
    compartido: 0,
  }
  for (const { factura, incompleta } of facturas) {
    const v = valores[factura.toUpperCase()]
    if (!v) {
      total.sinValor++
      continue
    }
    if (incompleta) {
      total.porCompletar += v.valor
      total.incompletas++
    } else {
      total.aRadicar += v.valor
      total.completas++
      total.compartido += v.compartido
    }
  }
  return total
}
