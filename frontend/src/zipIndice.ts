/*
 * Lectura del índice (directorio central) de un ZIP en el navegador, sin
 * descomprimir nada ni cargar el archivo completo en memoria: solo se leen
 * con File.slice el final del archivo (EOCD) y el directorio central.
 * Soporta ZIP64. Sin dependencias.
 */

export interface EntradaZip {
  ruta: string
  tamano: number
  /** Para leer el contenido después: posición del encabezado local, método y tamaño comprimido */
  offset?: number
  metodo?: number
  comprimido?: number
}

export type IndiceZip =
  | { estado: 'ok'; entradas: EntradaZip[] }
  | { estado: 'error'; mensaje: string }

const FIRMA_EOCD = 0x06054b50
const FIRMA_LOCALIZADOR_ZIP64 = 0x07064b50
const FIRMA_EOCD64 = 0x06064b50
const FIRMA_CENTRAL = 0x02014b50
const TAMANO_EOCD = 22
const MAX_COMENTARIO = 0xffff

// CP437 (codificación clásica de nombres en ZIP) para los bytes 0x80–0xFF
const CP437_ALTO =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '

const utf8 = new TextDecoder('utf-8', { fatal: true })

function decodificarNombre(bytes: Uint8Array, esUtf8: boolean): string {
  if (esUtf8) return new TextDecoder('utf-8').decode(bytes)

  // Sin la bandera UTF-8 muchas herramientas igual escriben UTF-8 (ej. 7-Zip, macOS):
  // si los bytes son UTF-8 válido se usa; si no, CP437.
  try {
    return utf8.decode(bytes)
  } catch {
    let texto = ''
    for (const b of bytes) texto += b < 0x80 ? String.fromCharCode(b) : CP437_ALTO[b - 0x80]
    return texto
  }
}

async function leerTrozo(archivo: File, inicio: number, fin: number): Promise<DataView> {
  const buffer = await archivo.slice(inicio, fin).arrayBuffer()
  return new DataView(buffer)
}

function leerUint64(vista: DataView, pos: number): number {
  // Number es exacto hasta 2^53: suficiente para tamaños de archivo reales
  return vista.getUint32(pos, true) + vista.getUint32(pos + 4, true) * 2 ** 32
}

async function ubicarDirectorioCentral(archivo: File): Promise<{ inicio: number; tamano: number; total: number }> {
  if (archivo.size < TAMANO_EOCD) throw new Error('El archivo es demasiado pequeño para ser un ZIP.')

  const inicioCola = Math.max(0, archivo.size - (TAMANO_EOCD + MAX_COMENTARIO))
  const cola = await leerTrozo(archivo, inicioCola, archivo.size)

  let posEocd = -1
  for (let i = cola.byteLength - TAMANO_EOCD; i >= 0; i--) {
    if (cola.getUint32(i, true) === FIRMA_EOCD) {
      posEocd = i
      break
    }
  }
  if (posEocd < 0) throw new Error('No se encontró el índice del ZIP (¿archivo dañado o incompleto?).')

  let total = cola.getUint16(posEocd + 10, true)
  let tamano = cola.getUint32(posEocd + 12, true)
  let inicio = cola.getUint32(posEocd + 16, true)

  // ZIP64: el localizador va justo antes del EOCD
  const posLocalizador = posEocd - 20
  const esZip64 = total === 0xffff || tamano === 0xffffffff || inicio === 0xffffffff
  if (posLocalizador >= 0 && cola.getUint32(posLocalizador, true) === FIRMA_LOCALIZADOR_ZIP64) {
    const offsetEocd64 = leerUint64(cola, posLocalizador + 8)
    const eocd64 = await leerTrozo(archivo, offsetEocd64, offsetEocd64 + 56)
    if (eocd64.getUint32(0, true) !== FIRMA_EOCD64) throw new Error('Índice ZIP64 inválido.')
    total = leerUint64(eocd64, 32)
    tamano = leerUint64(eocd64, 40)
    inicio = leerUint64(eocd64, 48)
  } else if (esZip64) {
    throw new Error('Índice ZIP64 incompleto.')
  }

  if (inicio + tamano > archivo.size) throw new Error('El índice del ZIP apunta fuera del archivo.')
  return { inicio, tamano, total }
}

export async function leerIndiceZip(archivo: File): Promise<IndiceZip> {
  try {
    const { inicio, tamano, total } = await ubicarDirectorioCentral(archivo)
    const vista = await leerTrozo(archivo, inicio, inicio + tamano)
    const bytes = new Uint8Array(vista.buffer)
    const entradas: EntradaZip[] = []

    let pos = 0
    for (let n = 0; n < total; n++) {
      if (pos + 46 > vista.byteLength || vista.getUint32(pos, true) !== FIRMA_CENTRAL) {
        throw new Error('El índice del ZIP está dañado.')
      }

      const banderas = vista.getUint16(pos + 8, true)
      const metodo = vista.getUint16(pos + 10, true)
      let comprimido = vista.getUint32(pos + 20, true)
      let tamanoReal = vista.getUint32(pos + 24, true)
      let offset = vista.getUint32(pos + 42, true)
      const largoNombre = vista.getUint16(pos + 28, true)
      const largoExtra = vista.getUint16(pos + 30, true)
      const largoComentario = vista.getUint16(pos + 32, true)

      const ruta = decodificarNombre(bytes.subarray(pos + 46, pos + 46 + largoNombre), (banderas & 0x0800) !== 0)

      // Campo extra ZIP64 (0x0001): los valores en 0xFFFFFFFF vienen ahí, en orden
      if (tamanoReal === 0xffffffff || comprimido === 0xffffffff || offset === 0xffffffff) {
        let extra = pos + 46 + largoNombre
        const finExtra = extra + largoExtra
        while (extra + 4 <= finExtra) {
          const id = vista.getUint16(extra, true)
          const largo = vista.getUint16(extra + 2, true)
          if (id === 0x0001) {
            const fin = extra + 4 + largo
            let campo = extra + 4
            if (tamanoReal === 0xffffffff && campo + 8 <= fin) {
              tamanoReal = leerUint64(vista, campo)
              campo += 8
            }
            if (comprimido === 0xffffffff && campo + 8 <= fin) {
              comprimido = leerUint64(vista, campo)
              campo += 8
            }
            if (offset === 0xffffffff && campo + 8 <= fin) offset = leerUint64(vista, campo)
            break
          }
          extra += 4 + largo
        }
      }

      if (!ruta.endsWith('/') && !ruta.endsWith('\\')) {
        entradas.push({ ruta: ruta.replace(/\\/g, '/'), tamano: tamanoReal, offset, metodo, comprimido })
      }

      pos += 46 + largoNombre + largoExtra + largoComentario
    }

    return { estado: 'ok', entradas }
  } catch (err) {
    return { estado: 'error', mensaje: err instanceof Error ? err.message : 'No se pudo leer el ZIP.' }
  }
}

/** Lee el contenido de una entrada pequeña (texto), sin cargar el resto del ZIP. */
export async function leerTextoEntrada(archivo: File, entrada: EntradaZip): Promise<string> {
  const { offset, metodo, comprimido } = entrada
  if (offset === undefined || comprimido === undefined) throw new Error('Entrada sin posición.')
  const local = await leerTrozo(archivo, offset, offset + 30)
  if (local.getUint32(0, true) !== 0x04034b50) throw new Error('Encabezado local inválido.')
  const inicio = offset + 30 + local.getUint16(26, true) + local.getUint16(28, true)
  const datos = archivo.slice(inicio, inicio + comprimido)

  if (metodo === 0) return new TextDecoder('utf-8').decode(await datos.arrayBuffer())
  if (metodo !== 8) throw new Error('Compresión no soportada.')
  const flujo = datos.stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new TextDecoder('utf-8').decode(await new Response(flujo).arrayBuffer())
}

export function claveArchivo(archivo: File): string {
  return `${archivo.name}|${archivo.size}|${archivo.lastModified}`
}

export interface ConteoLocal {
  pdf: number
  rips: number
  cuv: number
  xml: number
  otros: number
}

/** Conteo rápido por tipo, solo con los nombres (respaldo si el servidor no responde). */
export function contarTipos(entradas: EntradaZip[]): ConteoLocal {
  const conteo: ConteoLocal = { pdf: 0, rips: 0, cuv: 0, xml: 0, otros: 0 }
  for (const { ruta } of entradas) {
    const nombre = ruta.split('/').pop()?.toLowerCase() ?? ''
    if (nombre.endsWith('.pdf')) conteo.pdf++
    else if (nombre.includes('cuv') && (nombre.endsWith('.json') || nombre.endsWith('.txt'))) conteo.cuv++
    else if (nombre.endsWith('.json')) conteo.rips++
    else if (nombre.endsWith('.xml')) conteo.xml++
    else conteo.otros++
  }
  return conteo
}
