import { useState } from 'react'
import { IconChevron, IconFlecha, IconLimpiar, IconMas, IconTrash } from '../icons'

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
  function actualizarPar(indice: number, campo: keyof ParPrefijo, valor: string) {
    onCambiar(pares.map((par, i) => (i === indice ? { ...par, [campo]: valor } : par)))
  }

  function agregarPar() {
    onCambiar([...pares, { origen: '', destino: '' }])
  }

  function quitarPar(indice: number) {
    const restantes = pares.filter((_, i) => i !== indice)
    onCambiar(restantes.length > 0 ? restantes : [{ origen: '', destino: '' }])
  }

  const ejemplo = pares.find((p) => p.origen.trim() && p.destino.trim())
  const hayIncompletas = pares.some((p) => Boolean(p.origen.trim()) !== Boolean(p.destino.trim()))

  const validas = pares.filter((p) => p.origen.trim() && p.destino.trim())

  return (
    <div className="reglas">
      <div className="reglas-resumen">
        <ul className="reglas-lista" aria-label="Reglas activas">
          {validas.length === 0 && <li className="reglas-vacio">Sin reglas: los nombres no cambian.</li>}
          {validas.slice(0, 3).map((p, i) => (
            <li key={`${i}-${p.origen}`} className="regla-chip">
              <code>{p.origen.trim()}</code>
              <IconFlecha size={12} />
              <code className="regla-chip-destino">{p.destino.trim()}</code>
            </li>
          ))}
          {validas.length > 3 && <li className="reglas-mas">+{validas.length - 3} más</li>}
          {modificado && <li className="insignia">Modificadas</li>}
        </ul>
        <button
          type="button"
          className="boton boton-fantasma reglas-alternar"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls="editor-reglas"
        >
          {abierto ? 'Ocultar reglas' : 'Editar reglas'}
          <span className={`reglas-chevron ${abierto ? 'abierto' : ''}`} aria-hidden="true">
            <IconChevron size={14} />
          </span>
        </button>
      </div>

    <fieldset className="editor-mapeo" disabled={deshabilitado} id="editor-reglas" hidden={!abierto}>
      <legend className="sr-only">Reglas de renombrado</legend>

      <div className="mapeo-tabla" role="group" aria-label="Prefijos">
        <div className="mapeo-cabecera" aria-hidden="true">
          <span>Prefijo original</span>
          <span />
          <span>Prefijo nuevo</span>
          <span />
        </div>

        {pares.map((par, indice) => {
          const incompleta = Boolean(par.origen.trim()) !== Boolean(par.destino.trim())
          return (
            <div className="mapeo-fila" key={indice}>
              <input
                type="text"
                className="campo-texto campo-mono"
                placeholder="SI"
                value={par.origen}
                onChange={(e) => actualizarPar(indice, 'origen', e.target.value)}
                aria-label={`Prefijo original, regla ${indice + 1}`}
                aria-invalid={incompleta && !par.origen.trim()}
                spellCheck={false}
                autoComplete="off"
              />
              <span className="mapeo-flecha" aria-hidden="true">
                <IconFlecha size={15} />
              </span>
              <input
                type="text"
                className="campo-texto campo-mono"
                placeholder="FEV_900472731_SI"
                value={par.destino}
                onChange={(e) => actualizarPar(indice, 'destino', e.target.value)}
                aria-label={`Prefijo nuevo, regla ${indice + 1}`}
                aria-invalid={incompleta && !par.destino.trim()}
                spellCheck={false}
                autoComplete="off"
              />
              <button
                type="button"
                className="boton-icono boton-icono-peligro"
                onClick={() => quitarPar(indice)}
                aria-label={`Quitar regla ${indice + 1}`}
                title="Quitar regla"
              >
                <IconTrash size={15} />
              </button>
            </div>
          )
        })}
      </div>

      {hayIncompletas && (
        <p className="nota nota-alerta">Las reglas con un solo lado diligenciado se ignoran al procesar.</p>
      )}

      {ejemplo && (
        <p className="mapeo-ejemplo">
          <span className="mapeo-ejemplo-etiqueta">Ejemplo</span>
          <code>{ejemplo.origen.trim()}30230.pdf</code>
          <IconFlecha size={13} />
          <code className="mapeo-ejemplo-nuevo">{ejemplo.destino.trim()}30230.pdf</code>
        </p>
      )}

      <div className="mapeo-acciones">
        <button type="button" className="boton boton-fantasma" onClick={agregarPar}>
          <IconMas size={15} /> Agregar regla
        </button>
        {modificado && (
          <button type="button" className="boton boton-fantasma" onClick={onRestablecer}>
            <IconLimpiar size={15} /> Restablecer predeterminadas
          </button>
        )}
      </div>
    </fieldset>
    </div>
  )
}
