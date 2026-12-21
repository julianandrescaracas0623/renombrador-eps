/** Clases de Tailwind que se repiten en varios componentes. */

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-semibold transition-colors disabled:opacity-50'

export const boton = {
  primario: `${base} h-10 bg-accion px-4 text-sobre-accion enabled:hover:bg-accion-fuerte`,
  secundario: `${base} h-10 border border-gris/60 bg-hoja px-4 text-tinta enabled:hover:border-tinta enabled:hover:bg-mesa/60`,
  peligro: `${base} h-10 bg-sobre-falta px-4 text-hoja enabled:hover:opacity-90`,
  /** Acción secundaria dentro de una lista o un encabezado */
  texto:
    'inline-flex items-center gap-1.5 rounded-sm font-semibold text-accion underline decoration-accion/35 underline-offset-4 transition-colors enabled:hover:decoration-accion disabled:opacity-50 disabled:no-underline',
  icono:
    'inline-flex size-8 shrink-0 items-center justify-center rounded-sm text-gris transition-colors enabled:hover:bg-mesa enabled:hover:text-tinta disabled:opacity-40',
}

export const campo =
  'w-full rounded-sm border border-gris/60 bg-hoja px-2.5 text-tinta placeholder:text-gris/70 focus:border-accion focus:outline-2 focus:outline-offset-0 focus:outline-accion aria-invalid:border-sobre-falta'

/** Flecha de los <details>: gira al abrir */
export const resumenPlegable =
  "flex items-center gap-2 font-semibold select-none marker:content-none before:size-0 before:border-y-[5px] before:border-l-[7px] before:border-y-transparent before:border-l-gris before:transition-transform before:content-[''] group-open:before:rotate-90"
