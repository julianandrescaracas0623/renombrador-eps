import type { ReactNode } from 'react'
import { IconWarning } from '../icons'

/** Mensaje de error que impide seguir. */
export default function MensajeError({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-falta px-4 py-3 font-medium text-sobre-falta" role="alert">
      <span className="mt-0.5 shrink-0">
        <IconWarning size={17} />
      </span>
      <span>{children}</span>
    </p>
  )
}
