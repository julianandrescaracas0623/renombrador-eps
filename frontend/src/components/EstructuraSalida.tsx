import type { CSSProperties } from 'react'
import { IconCarpeta, IconFile, IconZip } from '../icons'

interface Props {
  lineas: string[]
}

function tipoDeLinea(nombre: string): 'carpeta' | 'zip' | 'nota' | 'archivo' {
  if (nombre.endsWith('/')) return 'carpeta'
  if (/\.zip$/i.test(nombre)) return 'zip'
  if (nombre.startsWith('…') || nombre.startsWith('...') || nombre.startsWith('(')) return 'nota'
  return 'archivo'
}

/** Vista previa del árbol que entrega la aseguradora (indentación de 2 espacios = 1 nivel). */
export default function EstructuraSalida({ lineas }: Props) {
  return (
    <ul className="arbol" aria-label="Estructura del archivo de salida">
      {lineas.map((linea, i) => {
        const nivel = Math.floor((linea.length - linea.trimStart().length) / 2)
        const nombre = linea.trim()
        const tipo = tipoDeLinea(nombre)

        return (
          <li key={i} className={`arbol-linea arbol-${tipo}`} style={{ '--nivel': nivel } as CSSProperties}>
            {tipo === 'carpeta' && <IconCarpeta size={14} />}
            {tipo === 'zip' && <IconZip size={14} />}
            {tipo === 'archivo' && <IconFile size={14} />}
            <span>{nombre}</span>
          </li>
        )
      })}
    </ul>
  )
}
