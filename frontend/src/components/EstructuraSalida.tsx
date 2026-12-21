interface Props {
  lineas: string[]
}

/** Vista previa del árbol que entrega la aseguradora (indentación de 2 espacios = 1 nivel). */
export default function EstructuraSalida({ lineas }: Props) {
  return (
    <ul className="nombre space-y-0.5 text-sm" aria-label="Estructura del archivo de salida">
      {lineas.map((linea, i) => {
        const nivel = Math.floor((linea.length - linea.trimStart().length) / 2)
        const nombre = linea.trim()
        const esCarpeta = nombre.endsWith('/')

        return (
          <li key={i} className="flex">
            {Array.from({ length: nivel }, (_, n) => (
              <span key={n} aria-hidden="true" className="-my-0.5 ml-1.5 w-3 shrink-0 border-l border-linea" />
            ))}
            <span className={esCarpeta ? 'font-semibold' : nombre.startsWith('(') ? 'text-gris italic' : 'text-gris'}>
              {nombre}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
