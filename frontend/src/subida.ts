// Mismo límite del servidor (MAX_CONTENT_MB = 2500)
export const LIMITE_BYTES = 2500 * 1024 * 1024

/** Suma los ZIP nuevos al lote y explica lo que se dejó por fuera. */
export function agregarZips(actuales: File[], lista: File[]): { archivos: File[]; nota: string | null } {
  const zips = lista.filter((f) => f.name.toLowerCase().endsWith('.zip'))
  const nuevos = zips.filter(
    (f) => !actuales.some((a) => a.name === f.name && a.size === f.size && a.lastModified === f.lastModified),
  )

  const ignorados = lista.length - zips.length
  const repetidos = zips.length - nuevos.length
  const partes: string[] = []
  if (ignorados > 0) partes.push(`${ignorados} archivo${ignorados === 1 ? ' no es ZIP y se ignoró' : 's no son ZIP y se ignoraron'}.`)
  if (repetidos > 0) partes.push(`${repetidos} ya estaba${repetidos === 1 ? '' : 'n'} en el lote.`)

  return {
    archivos: nuevos.length > 0 ? [...actuales, ...nuevos] : actuales,
    nota: partes.length > 0 ? partes.join(' ') : null,
  }
}
