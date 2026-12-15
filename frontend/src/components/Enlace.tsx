import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { navegar } from '../router'

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string
}

/** <a> que navega sin recargar la página (Ctrl/⌘ + clic sigue abriendo otra pestaña). */
export default function Enlace({ href, onClick, ...resto }: Props) {
  function alHacerClic(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navegar(href)
  }

  return <a href={href} onClick={alHacerClic} {...resto} />
}
