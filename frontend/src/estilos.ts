/** Clases de Tailwind que se repiten en varios componentes. */

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition disabled:opacity-50'

export const boton = {
  primario: `${base} h-11 bg-accion px-5 text-sobre-accion shadow-sm shadow-accion/30 enabled:hover:bg-accion-fuerte enabled:active:scale-[0.98]`,
  /** Sobre el panel azul del lote */
  claro: `${base} h-12 bg-white px-6 text-[#0f2456] shadow-lg shadow-black/20 enabled:hover:bg-[#e6f1ff] enabled:active:scale-[0.98]`,
  secundario: `${base} h-11 border border-linea bg-hoja px-5 text-tinta enabled:hover:border-gris/60 enabled:hover:bg-mesa`,
  peligro: `${base} h-11 bg-sobre-falta px-5 text-hoja enabled:hover:opacity-90`,
  /** Acción secundaria dentro de una lista o un encabezado */
  texto:
    'inline-flex items-center gap-1.5 rounded-lg font-semibold text-accion transition enabled:hover:text-accion-fuerte enabled:hover:underline enabled:hover:underline-offset-4 disabled:opacity-50',
  icono:
    'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gris transition enabled:hover:bg-mesa enabled:hover:text-tinta disabled:opacity-40',
}

/** Panel blanco sobre el fondo */
export const panel = 'rounded-2xl border border-linea bg-hoja shadow-[0_1px_2px_rgb(15_36_86/0.04),0_8px_24px_-12px_rgb(15_36_86/0.12)]'

export const campo =
  'w-full rounded-xl border border-borde bg-hoja px-3 text-tinta placeholder:text-gris/70 focus:border-accion focus:outline-3 focus:outline-offset-0 focus:outline-accion/25 aria-invalid:border-sobre-falta'

/** Flecha de los <details>: gira al abrir */
export const resumenPlegable =
  "flex items-center gap-2.5 font-semibold select-none marker:content-none before:size-2 before:-rotate-45 before:border-r-2 before:border-b-2 before:border-gris before:transition-transform before:content-[''] group-open:before:rotate-45"

/** Opción de la barra lateral */
export const opcionMenu =
  'relative flex h-11 w-full items-center gap-3 rounded-xl px-3.5 whitespace-nowrap lg:group-data-cerrada/barra:justify-center lg:group-data-cerrada/barra:px-0 font-medium text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:-outline-offset-2 aria-[current=page]:bg-white/15 aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:ring-1 aria-[current=page]:ring-white/20'

/** Texto de la barra lateral que se oculta al plegarla (los lectores de pantalla lo siguen leyendo) */
export const textoMenu = 'lg:group-data-cerrada/barra:sr-only'
