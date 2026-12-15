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

function monograma(nombre: string): string {
  const palabras = nombre.split(/\s+/).filter(Boolean)
  if (palabras.length > 1) return (palabras[0][0] + palabras[1][0]).toUpperCase()
  const palabra = palabras[0] ?? '?'
  // Siglas cortas (SOS) completas; el resto, dos letras (FOMAG → FO, Coomeva → CO)
  if (palabra === palabra.toUpperCase() && palabra.length <= 3) return palabra
  return palabra.slice(0, 2).toUpperCase()
}

/** Selector compacto: una fila de opciones agrupadas por categoría (radios nativos: flechas del teclado). */
export default function SelectorEps({ epsList, epsSeleccionada, onCambiar, deshabilitado }: Props) {
  const grupos = CATEGORIAS.map((cat) => ({
    ...cat,
    lista: epsList.filter((eps) => (eps.categoria ?? 'eps') === cat.id),
  })).filter((g) => g.lista.length > 0)

  return (
    <fieldset className="selector-eps" disabled={deshabilitado}>
      <legend className="sr-only">Aseguradora</legend>

      {grupos.map((grupo) => (
        <div className="grupo-eps" key={grupo.id} role="group" aria-labelledby={`grupo-eps-${grupo.id}`}>
          <span className="grupo-eps-titulo" id={`grupo-eps-${grupo.id}`}>
            {grupo.titulo}
          </span>
          <div className="opciones-eps">
            {grupo.lista.map((eps) => {
              const activa = eps.id === epsSeleccionada
              return (
                <label key={eps.id} className={`opcion-eps ${activa ? 'activa' : ''}`} title={descripcionEps(eps)}>
                  <input
                    type="radio"
                    name="eps"
                    value={eps.id}
                    checked={activa}
                    onChange={() => onCambiar(eps.id)}
                    className="sr-only"
                  />
                  <span className={`eps-monograma eps-monograma-${grupo.id}`} aria-hidden="true">
                    {monograma(eps.nombre)}
                  </span>
                  <span className="opcion-eps-nombre">{eps.nombre}</span>
                </label>
              )
            })}
          </div>
        </div>
      ))}
    </fieldset>
  )
}
