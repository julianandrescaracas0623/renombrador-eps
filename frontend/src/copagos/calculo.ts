/*
 * Cálculo del porcentaje de copago (medicina prepagada).
 * Equivale a la hoja "FORMULA SEGUROS BOLIVAR CALCULAR COPAGO":
 *   porcentaje = copago / valor del servicio * 100
 * Funciones puras, sin React, para poder probarlas por separado.
 */

/** Máximo de dígitos aceptados (billones): mantiene los cálculos dentro de la precisión de Number. */
export const MAX_DIGITOS = 13

export type CampoCopago = 'servicio' | 'copago'

export type ResultadoCopago =
  | { estado: 'incompleto' }
  | { estado: 'error'; campo: CampoCopago; mensaje: string }
  | {
      estado: 'ok'
      servicio: number
      copago: number
      /** Porcentaje que paga el paciente, sin redondear (0–100). */
      porcentajeCopago: number
      /** Valor que cubre la aseguradora (servicio − copago). */
      valorAseguradora: number
      porcentajeAseguradora: number
      /** servicio × porcentaje %, redondeado al peso: debe dar el copago. */
      verificacion: number
      coincide: boolean
    }

/** Solo los dígitos de un texto (para lo que se escribe tecla a tecla). */
export function soloDigitos(texto: string): number | null {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITOS)
  return digitos === '' ? null : Number(digitos)
}

/**
 * Interpreta un valor en pesos pegado desde otra parte: "386.309", "$ 386.309",
 * "386309", "386.309,50", "386,309" o "COP 386 309". Los centavos se redondean.
 */
export function parsearPesos(texto: string): number | null {
  const limpio = texto.replace(/[^\d.,]/g, '')
  if (!/\d/.test(limpio)) return null

  // Un separador final seguido de 1 o 2 dígitos son centavos (",50" o ".5")
  const centavos = /^(.*\d)[.,](\d{1,2})$/.exec(limpio)
  if (centavos) {
    const entero = soloDigitos(centavos[1]) ?? 0
    return Math.round(entero + Number(`0.${centavos[2]}`))
  }

  return soloDigitos(limpio)
}

/** 386309 → "386.309" (separador de miles colombiano). */
export function formatearPesos(valor: number): string {
  const [entero, decimales] = Math.abs(Math.round(valor * 100) / 100)
    .toFixed(Number.isInteger(valor) ? 0 : 2)
    .split('.')
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${valor < 0 ? '−' : ''}${conMiles}${decimales ? `,${decimales}` : ''}`
}

/** 22.72723... → "22,727" (coma decimal, como en Colombia). */
export function formatearPorcentaje(valor: number, decimales = 3): string {
  const [entero, fraccion] = valor.toFixed(decimales).split('.')
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return fraccion ? `${conMiles},${fraccion}` : conMiles
}

export function calcularCopago(servicio: number | null, copago: number | null): ResultadoCopago {
  if (servicio !== null && servicio <= 0) {
    return { estado: 'error', campo: 'servicio', mensaje: 'El valor del servicio debe ser mayor que 0.' }
  }

  if (copago !== null && copago <= 0) {
    return { estado: 'error', campo: 'copago', mensaje: 'El valor que paga el paciente debe ser mayor que 0.' }
  }

  if (servicio === null || copago === null) return { estado: 'incompleto' }

  if (copago > servicio) {
    return {
      estado: 'error',
      campo: 'copago',
      mensaje: `El paciente no puede pagar más que el valor del servicio ($ ${formatearPesos(servicio)}).`,
    }
  }

  const porcentajeCopago = (copago / servicio) * 100
  const valorAseguradora = servicio - copago
  const verificacion = Math.round((servicio * porcentajeCopago) / 100)

  return {
    estado: 'ok',
    servicio,
    copago,
    porcentajeCopago,
    valorAseguradora,
    porcentajeAseguradora: (valorAseguradora / servicio) * 100,
    verificacion,
    coincide: verificacion === copago,
  }
}

/** Cuántos dígitos enteros trae un texto (sin ceros a la izquierda ni centavos finales). */
export function digitosEnteros(texto: string): number {
  return texto
    .replace(/[.,]\d{1,2}\s*$/, '')
    .replace(/\D/g, '')
    .replace(/^0+/, '').length
}
