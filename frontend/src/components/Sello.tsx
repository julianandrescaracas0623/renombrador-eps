interface Props {
  titulo: string
  eps: string
  fecha: string
  conPendientes: boolean
}

const formatoSello = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
const formatoHora = new Intl.DateTimeFormat('es-CO', { timeStyle: 'short' })

/** Sello de recibido: marca que el lote ya se procesó, con qué entidad y cuándo. */
export default function Sello({ titulo, eps, fecha, conPendientes }: Props) {
  const momento = new Date(fecha)

  return (
    <div className={`animate-sello select-none ${conPendientes ? 'text-sobre-falta' : 'text-accion'}`} aria-hidden="true">
      {/* El filtro irregulariza el borde, como tinta sobre papel */}
      <svg className="absolute size-0">
        <filter id="tinta">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="1.6" />
        </filter>
      </svg>
      <div className="-rotate-4 rounded-sm border-[3px] border-current p-[3px] [filter:url(#tinta)]">
        <div className="border border-current px-5 py-2.5 text-center leading-tight">
          <p className="text-sm font-semibold">{eps}</p>
          <p className="text-xl font-extrabold font-stretch-115%">{titulo}</p>
          <p className="text-sm font-semibold tabular-nums">
            {formatoSello.format(momento)}, {formatoHora.format(momento)}
          </p>
        </div>
      </div>
    </div>
  )
}
