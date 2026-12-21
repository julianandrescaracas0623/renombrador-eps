import { IconCarpeta, IconCuv, IconJson, IconPdf, IconXml, IconZip } from '../icons'

interface Props {
  lineas: string[]
}

function icono(nombre: string) {
  if (nombre.endsWith('.zip')) return <IconZip size={16} />
  if (nombre.endsWith('/')) return <IconCarpeta size={16} />
  if (nombre.includes('CUV')) return <IconCuv size={16} />
  if (nombre.endsWith('.json')) return <IconJson size={16} />
  if (nombre.endsWith('.xml')) return <IconXml size={16} />
  return nombre.endsWith('.pdf') ? <IconPdf size={16} /> : null
}

/** Vista previa del árbol que entrega la aseguradora (indentación de 2 espacios = 1 nivel). */
export default function EstructuraSalida({ lineas }: Props) {
  return (
    <ul className="nombre space-y-1 text-[0.8125rem] leading-5" aria-label="Estructura del archivo de salida">
      {lineas.map((linea, i) => {
        const nivel = Math.floor((linea.length - linea.trimStart().length) / 2)
        const nombre = linea.trim()
        const contenedor = nombre.endsWith('/') || nombre.endsWith('.zip')

        return (
          <li key={i} className="flex gap-2" style={{ paddingLeft: `${nivel * 0.875}rem` }}>
            <span className={`mt-0.5 ${contenedor ? 'text-accion' : nombre.endsWith('.pdf') ? 'text-sobre-falta' : 'text-gris'}`}>
              {icono(nombre)}
            </span>
            <span className={contenedor ? 'font-semibold' : nombre.startsWith('(') ? 'text-gris' : ''}>
              {nombre.replace(/\/$/, '')}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
