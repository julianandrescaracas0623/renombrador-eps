import { boton } from '../estilos'
import { IconSubir } from '../icons'

interface Props {
  onElegir: () => void
  deshabilitado?: boolean
  /** Con ZIP ya cargados ocupa una sola línea */
  compacta?: boolean
}

/** Invitación a soltar los ZIP. La hoja completa los recibe; esto solo dice dónde y cómo. */
export default function ZonaSubida({ onElegir, deshabilitado, compacta = false }: Props) {
  if (compacta)
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-dashed border-accion/50 bg-accion/5 px-4 py-2.5">
        <p className="flex items-center gap-2.5 font-medium">
          <span className="text-accion">
            <IconSubir size={19} />
          </span>
          Arrastra más ZIP para sumarlos al lote
        </p>
        <button type="button" className={boton.texto} onClick={onElegir} disabled={deshabilitado}>
          Elegir ZIP
        </button>
      </div>
    )

  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-accion/40 bg-linear-to-b from-accion/8 to-accion/2 px-6 py-12 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-linear-145 from-[#38b6ff] to-[#1668d8] text-white shadow-lg shadow-[#1668d8]/30">
        <IconSubir size={32} />
      </span>
      <p className="mt-5 text-xl font-bold tracking-tight">Arrastra aquí los ZIP de las facturas</p>
      <p className="mt-1.5 mb-6 text-gris">Tal como salen de tu sistema. Hasta 2,5 GB por lote, unos 100 ZIP de 20 MB.</p>
      <button type="button" className={boton.primario} onClick={onElegir} disabled={deshabilitado}>
        Elegir ZIP
      </button>
    </div>
  )
}
