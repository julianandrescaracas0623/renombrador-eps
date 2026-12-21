import { useLayoutEffect, useRef, useState } from 'react'
import { campo } from '../estilos'
import { digitosEnteros, formatearPesos, MAX_DIGITOS, parsearPesos, soloDigitos } from './calculo'

interface Props {
  id: string
  etiqueta: string
  ayuda: string
  valor: number | null
  onCambiar: (valor: number | null) => void
  error?: string | null
  placeholder?: string
}

/** Cuenta los dígitos que hay antes de la posición `pos` en `texto`. */
function digitosAntes(texto: string, pos: number): number {
  return texto.slice(0, pos).replace(/\D/g, '').length
}

/** Posición en `texto` justo después del dígito número `n`. */
function posicionTrasDigitos(texto: string, n: number): number {
  if (n === 0) return 0
  let vistos = 0
  for (let i = 0; i < texto.length; i++) {
    if (/\d/.test(texto[i])) vistos++
    if (vistos === n) return i + 1
  }
  return texto.length
}

/**
 * Campo de pesos colombianos: muestra los miles con punto mientras se escribe
 * (386.309) sin que el cursor salte, y entiende valores pegados como "$ 386.309".
 */
export default function CampoPesos({ id, etiqueta, ayuda, valor, onCambiar, error, placeholder }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const cursorPendiente = useRef<number | null>(null)
  const [excedido, setExcedido] = useState(false)
  const texto = valor === null ? '' : formatearPesos(valor)

  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input || cursorPendiente.current === null || document.activeElement !== input) return
    const pos = posicionTrasDigitos(texto, cursorPendiente.current)
    input.setSelectionRange(pos, pos)
    cursorPendiente.current = null
  })

  const idAyuda = `${id}-ayuda`
  const idError = `${id}-error`

  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        {etiqueta}
      </label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xl text-gris" aria-hidden="true">
          $
        </span>
        <input
          ref={inputRef}
          id={id}
          type="text"
          className={`${campo} h-13 pr-4 pl-9 text-right text-xl font-semibold tabular-nums placeholder:font-normal`}
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={texto}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${idError} ${idAyuda}` : idAyuda}
          onKeyDown={(e) => {
            // Borrar sobre un punto de miles no cambia el número (y el cursor saltaba al final):
            // se salta el punto para que Retroceso/Supr borren el dígito vecino.
            const input = e.currentTarget
            const inicio = input.selectionStart
            if (inicio === null || inicio !== input.selectionEnd) return
            if (e.key === 'Backspace' && inicio > 0 && input.value[inicio - 1] === '.') {
              input.setSelectionRange(inicio - 1, inicio - 1)
            } else if (e.key === 'Delete' && input.value[inicio] === '.') {
              input.setSelectionRange(inicio + 1, inicio + 1)
            }
          }}
          onChange={(e) => {
            const input = e.target
            cursorPendiente.current = digitosAntes(input.value, input.selectionStart ?? input.value.length)
            setExcedido(input.value.replace(/\D/g, '').replace(/^0+/, '').length > MAX_DIGITOS)
            onCambiar(soloDigitos(input.value))
          }}
          onPaste={(e) => {
            const input = e.currentTarget
            const todoSeleccionado = input.selectionStart === 0 && input.selectionEnd === input.value.length
            if (!todoSeleccionado && input.value !== '') return

            const pegado = parsearPesos(e.clipboardData.getData('text'))
            if (pegado === null) return
            e.preventDefault()
            setExcedido(digitosEnteros(e.clipboardData.getData('text')) > MAX_DIGITOS)
            cursorPendiente.current = formatearPesos(pegado).replace(/\D/g, '').length
            onCambiar(pegado)
          }}
        />
      </div>
      {error && (
        <p className="mt-1.5 font-semibold text-sobre-falta" id={idError}>
          {error}
        </p>
      )}
      {excedido && valor !== null && (
        <p className="mt-1.5" role="status">
          Máximo {MAX_DIGITOS} dígitos: se conservaron los primeros {MAX_DIGITOS}.
        </p>
      )}
      <p className="mt-1.5 text-sm text-gris" id={idAyuda}>
        {ayuda}
      </p>
    </div>
  )
}
