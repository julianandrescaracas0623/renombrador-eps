import type { CategoriaEps, EpsConfig } from '../api'
import { descripcionEps } from '../eps'

interface Props {
  epsList: EpsConfig[]
  epsSeleccionada: string
  onCambiar: (id: string) => void
  deshabilitado?: boolean
}

const CATEGORIAS: { id: CategoriaEps; titulo: string }[] = [
  { id: 'eps', titulo: 'EPS' },
  { id: 'prepagada', titulo: 'Medicina prepagada' },
]

/** Pestañas de carpeta: la elegida se une a la hoja del lote (radios nativos, flechas del teclado). */
export default function SelectorEps({ epsList, epsSeleccionada, onCambiar, deshabilitado }: Props) {
  const grupos = CATEGORIAS.map((cat) => ({
    ...cat,
    lista: epsList.filter((eps) => (eps.categoria ?? 'eps') === cat.id),
  })).filter((g) => g.lista.length > 0)

  return (
    <fieldset disabled={deshabilitado} className="flex flex-wrap gap-x-8 gap-y-4 lg:block lg:space-y-5">
      <legend className="sr-only">Aseguradora</legend>

      {grupos.map((grupo) => (
        <div key={grupo.id} role="group" aria-labelledby={`grupo-eps-${grupo.id}`}>
          <p className="mb-1.5 text-sm text-gris" id={`grupo-eps-${grupo.id}`}>
            {grupo.titulo}
          </p>
          <div className="flex flex-wrap gap-1 lg:block">
            {grupo.lista.map((eps) => (
              <label
                key={eps.id}
                title={descripcionEps(eps)}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 transition-colors hover:bg-hoja/60 has-checked:bg-hoja has-checked:font-bold has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accion lg:rounded-r-none lg:py-2.5"
              >
                <input
                  type="radio"
                  name="eps"
                  value={eps.id}
                  checked={eps.id === epsSeleccionada}
                  onChange={() => onCambiar(eps.id)}
                  className="size-4 focus-visible:outline-none"
                />
                {eps.nombre}
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  )
}
