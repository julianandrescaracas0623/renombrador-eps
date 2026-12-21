import { IconCheck, IconWarning } from '../icons'

interface Props {
  eps: string
  fecha: string
  conPendientes: boolean
}

const formato = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })

/** Marca de que el lote ya se procesó: con qué entidad y cuándo. */
export default function Sello({ eps, fecha, conPendientes }: Props) {
  return (
    <div className="flex items-center gap-4">
      <span
        className={`grid size-14 shrink-0 animate-listo place-items-center rounded-full ${conPendientes ? 'bg-falta text-sobre-falta' : 'bg-linear-145 from-[#38b6ff] to-[#1668d8] text-white shadow-lg shadow-[#1668d8]/30'}`}
      >
        {conPendientes ? <IconWarning size={26} /> : <IconCheck size={30} />}
      </span>
      <p className="leading-snug">
        <span className="block text-gris">{eps}</span>
        <span className="block text-sm text-gris tabular-nums">{formato.format(new Date(fecha))}</span>
      </p>
    </div>
  )
}
