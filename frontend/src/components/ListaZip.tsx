import { boton } from '../estilos'
import { formatearTamano } from '../historial'
import { IconTrash } from '../icons'
import { LIMITE_BYTES } from '../subida'
import type { IndiceZip } from '../zipIndice'
import { claveArchivo } from '../zipIndice'

interface Props {
  archivos: File[]
  onCambiar: (archivos: File[]) => void
  deshabilitado?: boolean
  /** Resultado de leer el índice de cada ZIP (por claveArchivo); undefined = leyendo */
  indices: Record<string, IndiceZip>
}

function textoIndice(indice: IndiceZip | undefined): string {
  if (!indice) return 'Leyendo…'
  if (indice.estado === 'error') return 'No se pudo leer'
  const n = indice.entradas.length
  return `${n.toLocaleString('es-CO')} archivo${n === 1 ? '' : 's'}`
}

export default function ListaZip({ archivos, onCambiar, deshabilitado, indices }: Props) {
  const tamano = archivos.reduce((acc, a) => acc + a.size, 0)
  const proporcion = Math.min(1, tamano / LIMITE_BYTES)

  return (
    <section aria-labelledby="zip-titulo">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id="zip-titulo" className="font-semibold">
          Archivos del lote
        </h2>
        <button
          type="button"
          className={`${boton.texto} text-sm`}
          onClick={() => onCambiar([])}
          disabled={deshabilitado}
        >
          Quitar todos
        </button>
      </div>
      <p className="mt-0.5 text-sm text-gris tabular-nums">
        {archivos.length.toLocaleString('es-CO')} ZIP, {formatearTamano(tamano)} de 2,5 GB
      </p>
      <div
        className="mt-2 mb-3 h-1.5 overflow-hidden rounded-full bg-linea"
        role="meter"
        aria-label="Tamaño del lote frente al límite de 2,5 GB"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(proporcion * 100)}
        aria-valuetext={`${formatearTamano(tamano)} de 2,5 GB`}
      >
        <div
          className={`h-full rounded-full ${tamano > LIMITE_BYTES ? 'bg-sobre-falta' : 'bg-accion'}`}
          style={{ width: `${Math.max(proporcion * 100, 1)}%` }}
        />
      </div>
      <ul className="nombre max-h-72 overflow-y-auto rounded-xl border border-linea px-3.5 text-sm">
        {archivos.map((archivo, i) => {
          const indice = indices[claveArchivo(archivo)]
          return (
            <li
              key={`${i}-${archivo.name}-${archivo.size}-${archivo.lastModified}`}
              className="flex items-center gap-4 border-b border-linea py-0.5 last:border-b-0"
            >
              <span className="min-w-0 flex-1 truncate" title={archivo.name}>
                {archivo.name}
              </span>
              <span
                className={indice?.estado === 'error' ? 'font-semibold text-sobre-falta' : 'text-gris'}
                title={indice?.estado === 'error' ? indice.mensaje : undefined}
              >
                {textoIndice(indice)}
              </span>
              <span className="w-20 text-right text-gris max-sm:hidden">{formatearTamano(archivo.size)}</span>
              <button
                type="button"
                className={boton.icono}
                onClick={() => onCambiar(archivos.filter((_, n) => n !== i))}
                aria-label={`Quitar ${archivo.name}`}
                title="Quitar del lote"
                disabled={deshabilitado}
              >
                <IconTrash size={16} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
