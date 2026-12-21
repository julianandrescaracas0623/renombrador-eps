import { boton } from '../estilos'

interface Props {
  onElegir: () => void
  deshabilitado?: boolean
  /** Con ZIP ya cargados ocupa una sola línea */
  compacta?: boolean
}

/** Invitación a soltar los ZIP. La hoja completa los recibe; esto solo dice dónde y cómo. */
export default function ZonaSubida({ onElegir, deshabilitado, compacta = false }: Props) {
  return (
    <div
      className={`flex flex-wrap justify-between gap-x-6 gap-y-4 rounded-sm border-2 border-dashed border-accion/45 bg-accion/5 ${compacta ? 'items-center px-4 py-2.5' : 'flex-1 content-center items-center px-6 py-9'}`}
    >
      <div>
        <p className={compacta ? 'font-semibold' : 'text-xl font-bold'}>
          {compacta ? 'Arrastra más ZIP para sumarlos al lote' : 'Arrastra aquí los ZIP de las facturas'}
        </p>
        {!compacta && (
          <p className="mt-1 text-gris">
            Tal como salen de tu sistema. Hasta 2,5 GB por lote, unos 100 ZIP de 20 MB.
          </p>
        )}
      </div>
      <button
        type="button"
        className={compacta ? boton.texto : boton.primario}
        onClick={onElegir}
        disabled={deshabilitado}
      >
        Elegir ZIP
      </button>
    </div>
  )
}
