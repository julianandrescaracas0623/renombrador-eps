import { useRef, useState } from 'react'
import { formatearTamano } from '../historial'
import { IconSpinner, IconTrash, IconUpload, IconWarning, IconZip } from '../icons'
import type { IndiceZip } from '../zipIndice'
import { claveArchivo } from '../zipIndice'

interface Props {
  archivos: File[]
  onCambiar: (archivos: File[]) => void
  deshabilitado?: boolean
  /** Resultado de leer el índice de cada ZIP (por claveArchivo); undefined = leyendo */
  indices?: Record<string, IndiceZip>
}

// Mismo límite del servidor (MAX_CONTENT_MB = 2500)
export const LIMITE_BYTES = 2500 * 1024 * 1024

export default function SubidaArchivos({ archivos, onCambiar, deshabilitado, indices = {} }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const [nota, setNota] = useState<string | null>(null)

  function agregarArchivos(lista: FileList | null) {
    if (!lista || deshabilitado) return

    const todos = Array.from(lista)
    const zips = todos.filter((f) => f.name.toLowerCase().endsWith('.zip'))
    const nuevos = zips.filter(
      (f) => !archivos.some((a) => a.name === f.name && a.size === f.size && a.lastModified === f.lastModified),
    )

    const ignorados = todos.length - zips.length
    const repetidos = zips.length - nuevos.length
    const partes: string[] = []
    if (ignorados > 0) partes.push(`${ignorados} archivo${ignorados === 1 ? '' : 's'} no ZIP ignorado${ignorados === 1 ? '' : 's'}`)
    if (repetidos > 0) partes.push(`${repetidos} ya estaba${repetidos === 1 ? '' : 'n'} en la lista`)
    setNota(partes.length > 0 ? `${partes.join(' · ')}.` : null)

    if (nuevos.length > 0) onCambiar([...archivos, ...nuevos])
  }

  function quitarArchivo(indice: number) {
    onCambiar(archivos.filter((_, i) => i !== indice))
  }

  const tamanoTotal = archivos.reduce((acc, a) => acc + a.size, 0)
  const proporcion = Math.min(1, tamanoTotal / LIMITE_BYTES)
  const excede = tamanoTotal > LIMITE_BYTES

  return (
    <div className="subida">
      <button
        type="button"
        className={`zona-drop ${arrastrando ? 'arrastrando' : ''}`}
        onClick={() => inputRef.current?.click()}
        disabled={deshabilitado}
        aria-describedby="zona-drop-ayuda"
        onDragOver={(e) => {
          e.preventDefault()
          if (!deshabilitado) setArrastrando(true)
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastrando(false)
          agregarArchivos(e.dataTransfer.files)
        }}
      >
        <span className="zona-drop-icono">
          <IconUpload size={22} />
        </span>
        <span className="zona-drop-titulo">
          Arrastra tus ZIP aquí o <span className="zona-drop-enlace">selecciónalos</span>
        </span>
        <span className="zona-drop-ayuda" id="zona-drop-ayuda">
          Solo archivos .zip · hasta 2,5 GB por lote (unos 100 ZIP de 20 MB)
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip"
        multiple
        hidden
        onChange={(e) => {
          agregarArchivos(e.target.files)
          // Se reinicia para que volver a elegir el mismo ZIP dispare onChange
          e.target.value = ''
        }}
      />

      <p className="nota" role="status">
        {nota}
      </p>

      {archivos.length > 0 && (
        <div className="lista-archivos-contenedor">
          <div className="lista-archivos-cabecera">
            <span>
              <strong>{archivos.length}</strong> archivo{archivos.length === 1 ? '' : 's'} ·{' '}
              {formatearTamano(tamanoTotal)}
            </span>
            <button
              type="button"
              className="boton-texto boton-texto-peligro"
              onClick={() => onCambiar([])}
              disabled={deshabilitado}
            >
              Quitar todos
            </button>
          </div>

          <div
            className={`medidor ${excede ? 'medidor-excedido' : ''}`}
            role="meter"
            aria-label="Tamaño del lote frente al límite de 2,5 GB"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(proporcion * 100)}
            aria-valuetext={`${formatearTamano(tamanoTotal)} de 2,5 GB`}
          >
            <span style={{ width: `${Math.max(proporcion * 100, 1.5)}%` }} />
          </div>
          {excede && (
            <p className="nota nota-error">El lote supera 2,5 GB. Quita algunos ZIP y procésalos en otro lote.</p>
          )}

          <ul className="lista-archivos">
            {archivos.map((archivo, indice) => (
              <li key={`${indice}-${archivo.name}-${archivo.size}-${archivo.lastModified}`}>
                <span className="lista-archivos-icono">
                  <IconZip size={16} />
                </span>
                <span className="lista-archivos-nombre" title={archivo.name}>
                  {archivo.name}
                </span>
                <EstadoIndice indice={indices[claveArchivo(archivo)]} />
                <span className="lista-archivos-tamano">{formatearTamano(archivo.size)}</span>
                <button
                  type="button"
                  className="boton-icono boton-icono-peligro"
                  onClick={() => quitarArchivo(indice)}
                  aria-label={`Quitar ${archivo.name}`}
                  title="Quitar"
                  disabled={deshabilitado}
                >
                  <IconTrash size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function EstadoIndice({ indice }: { indice: IndiceZip | undefined }) {
  if (!indice) {
    return (
      <span className="lista-archivos-estado">
        <IconSpinner size={12} /> Leyendo…
      </span>
    )
  }
  if (indice.estado === 'error') {
    return (
      <span className="lista-archivos-estado estado-ilegible" title={indice.mensaje}>
        <IconWarning size={12} /> No se pudo leer
      </span>
    )
  }
  const n = indice.entradas.length
  return (
    <span className="lista-archivos-estado">
      {n.toLocaleString('es-CO')} archivo{n === 1 ? '' : 's'}
    </span>
  )
}
