import { useEffect, useRef } from 'react'
import { IconTrash } from '../icons'

interface Props {
  abierto: boolean
  titulo: string
  mensaje: string
  textoConfirmar: string
  onConfirmar: () => void
  onCancelar: () => void
  /** id del elemento que recibe el foco al cerrar si el que abrió el modal quedó deshabilitado o desapareció */
  enfoqueAlternativo?: string
}

export default function ModalConfirmacion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  onConfirmar,
  onCancelar,
  enfoqueAlternativo,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const previoRef = useRef<HTMLElement | null>(null)

  // <dialog> nativo: atrapa el foco, bloquea el fondo y cierra con Esc
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (abierto && !dialog.open) {
      previoRef.current = document.activeElement as HTMLElement | null
      dialog.showModal()
    }
    if (!abierto && dialog.open) {
      dialog.close()
      const previo = previoRef.current as (HTMLElement & { disabled?: boolean }) | null
      if (!previo || !previo.isConnected || previo.disabled) {
        if (enfoqueAlternativo) document.getElementById(enfoqueAlternativo)?.focus()
      }
    }
  }, [abierto, enfoqueAlternativo])

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="modal-titulo"
      aria-describedby="modal-mensaje"
      onCancel={(e) => {
        e.preventDefault()
        onCancelar()
      }}
      onClick={(e) => {
        // Clic en el fondo (fuera de la caja) cancela
        if (e.target === e.currentTarget) onCancelar()
      }}
    >
      <div className="modal-caja">
        <span className="modal-icono" aria-hidden="true">
          <IconTrash size={20} />
        </span>
        <div className="modal-texto">
          <h2 id="modal-titulo">{titulo}</h2>
          <p id="modal-mensaje">{mensaje}</p>
        </div>

        <div className="modal-acciones">
          <button type="button" className="boton boton-secundario" onClick={onCancelar} autoFocus>
            Cancelar
          </button>
          <button type="button" className="boton boton-peligro" onClick={onConfirmar}>
            {textoConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  )
}
