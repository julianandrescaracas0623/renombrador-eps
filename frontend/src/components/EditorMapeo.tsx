import { useState } from 'react'
import { boton, campo } from '../estilos'
import { IconCheck, IconFlecha, IconLapiz, IconMas, IconTrash } from '../icons'

export interface ParPrefijo {
  origen: string
  destino: string
}

interface Props {
  pares: ParPrefijo[]
  onCambiar: (pares: ParPrefijo[]) => void
  modificado: boolean
  onRestablecer: () => void
  deshabilitado?: boolean
}

export default function EditorMapeo({ pares, onCambiar, modificado, onRestablecer, deshabilitado }: Props) {
  const [abierto, setAbierto] = useState(false)

  function actualizarPar(indice: number, clave: keyof ParPrefijo, valor: string) {
    onCambiar(pares.map((par, i) => (i === indice ? { ...par, [clave]: valor } : par)))
  }

  function agregarPar() {
    onCambiar([...pares, { origen: '', destino: '' }])
  }

  function quitarPar(indice: number) {
    const restantes = pares.filter((_, i) => i !== indice)
    onCambiar(restantes.length > 0 ? restantes : [{ origen: '', destino: '' }])
  }

  const validas = pares.filter((p) => p.origen.trim() && p.destino.trim())
  const ejemplo = validas[0]
  const hayIncompletas = pares.some((p) => Boolean(p.origen.trim()) !== Boolean(p.destino.trim()))

  return (
    <section aria-labelledby="reglas-titulo">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="reglas-titulo" className="text-sm font-medium text-gris">
          Reglas de renombrado{modificado && ' (modificadas)'}
        </h2>
        {!abierto && (
          <ul className="nombre flex min-w-0 flex-1 flex-wrap gap-2 text-sm max-sm:order-last max-sm:basis-full" aria-label="Reglas activas">
            {validas.length === 0 && <li>Sin reglas: los nombres no cambian.</li>}
            {validas.map((p, i) => (
              <li key={`${i}-${p.origen}`} className="flex items-center gap-1.5 rounded-lg bg-mesa px-2.5 py-1">
                <span className="text-gris">{p.origen.trim()}</span>
                <span className="text-gris">
                  <IconFlecha size={12} />
                </span>
                <span className="sr-only">pasa a</span>
                <span className="font-semibold">{p.destino.trim()}</span>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className={`${boton.texto} ml-auto text-sm`}
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls="editor-reglas"
        >
          {abierto ? <IconCheck size={15} /> : <IconLapiz size={14} />}
          {abierto ? 'Listo' : 'Editar'}
        </button>
      </div>

      <fieldset disabled={deshabilitado} id="editor-reglas" hidden={!abierto} className="mt-3">
        <legend className="sr-only">Reglas de renombrado</legend>

        <ul className="grid gap-3 md:grid-cols-2">
          {pares.map((par, indice) => {
            const incompleta = Boolean(par.origen.trim()) !== Boolean(par.destino.trim())
            return (
              <li key={indice} className="flex items-center gap-1 rounded-xl bg-mesa py-3 pr-1.5 pl-3.5">
                <div className="grid flex-1 grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 text-sm">
                  <label htmlFor={`regla-${indice}-origen`} className="text-gris">
                    De
                  </label>
                  <input
                    id={`regla-${indice}-origen`}
                    type="text"
                    className={`${campo} nombre h-9`}
                    placeholder="SI"
                    value={par.origen}
                    onChange={(e) => actualizarPar(indice, 'origen', e.target.value)}
                    aria-label={`Prefijo original, regla ${indice + 1}`}
                    aria-invalid={incompleta && !par.origen.trim()}
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <label htmlFor={`regla-${indice}-destino`} className="text-gris">
                    A
                  </label>
                  <input
                    id={`regla-${indice}-destino`}
                    type="text"
                    className={`${campo} nombre h-9`}
                    placeholder="FEV_900472731_SI"
                    value={par.destino}
                    onChange={(e) => actualizarPar(indice, 'destino', e.target.value)}
                    aria-label={`Prefijo nuevo, regla ${indice + 1}`}
                    aria-invalid={incompleta && !par.destino.trim()}
                    spellCheck={false}
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  className={boton.icono}
                  onClick={() => quitarPar(indice)}
                  aria-label={`Quitar regla ${indice + 1}`}
                  title="Quitar regla"
                >
                  <IconTrash size={16} />
                </button>
              </li>
            )
          })}
        </ul>

        {hayIncompletas && (
          <p className="mt-2 text-sm text-gris">Las reglas con un solo lado diligenciado se ignoran al procesar.</p>
        )}

        {ejemplo && (
          <p className="nombre mt-3 text-sm">
            <span className="text-gris">Ejemplo: {ejemplo.origen.trim()}30230.pdf queda como </span>
            <span className="font-semibold">{ejemplo.destino.trim()}30230.pdf</span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <button type="button" className={boton.texto} onClick={agregarPar}>
            <IconMas size={15} /> Agregar regla
          </button>
          {modificado && (
            <button type="button" className={boton.texto} onClick={onRestablecer}>
              Volver a las originales
            </button>
          )}
        </div>
      </fieldset>
    </section>
  )
}
