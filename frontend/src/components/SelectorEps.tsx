import type { CategoriaEps, EpsConfig } from '../api'
import { descripcionEps } from '../eps'
import { IconCheck } from '../icons'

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

/** Tarjetas para elegir la entidad (radios nativos: se manejan con las flechas del teclado). */
export default function SelectorEps({ epsList, epsSeleccionada, onCambiar, deshabilitado }: Props) {
  const grupos = CATEGORIAS.map((cat) => ({
    ...cat,
    lista: epsList.filter((eps) => (eps.categoria ?? 'eps') === cat.id),
  })).filter((g) => g.lista.length > 0)

  return (
    <fieldset disabled={deshabilitado} className="flex flex-wrap gap-x-6 gap-y-4">
      <legend className="sr-only">Aseguradora</legend>

      {grupos.map((grupo) => (
        <div
          key={grupo.id}
          role="group"
          aria-labelledby={`grupo-eps-${grupo.id}`}
          className="min-w-0 max-sm:basis-full"
          style={{ flexGrow: grupo.lista.length }}
        >
          <p className="mb-2 text-sm font-medium text-gris" id={`grupo-eps-${grupo.id}`}>
            {grupo.titulo}
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {grupo.lista.map((eps) => (
              <label
                key={eps.id}
                title={descripcionEps(eps)}
                className="group relative flex flex-1 items-center gap-3 rounded-xl border border-linea px-3 py-2.5 leading-tight font-medium sm:whitespace-nowrap transition hover:border-accion/50 hover:bg-accion/4 has-checked:border-accion has-checked:bg-accion/8 has-checked:font-semibold has-checked:ring-1 has-checked:ring-accion has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accion"
              >
                <input
                  type="radio"
                  name="eps"
                  value={eps.id}
                  checked={eps.id === epsSeleccionada}
                  onChange={() => onCambiar(eps.id)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-borde/50 text-transparent transition peer-checked:border-accion peer-checked:bg-accion peer-checked:text-sobre-accion"
                >
                  <IconCheck size={14} />
                </span>
                {eps.nombre}
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  )
}
