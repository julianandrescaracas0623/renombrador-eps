import type { TotalLote } from '../valores'
import { formatoPesos } from '../valores'

interface Props {
  total: TotalLote
  /** En el resultado ya no se habla de "a radicar" sino de lo procesado */
  procesado?: boolean
  /** Sobre el panel azul del lote */
  sobreAzul?: boolean
}

/** Valor del lote según el XML de cada factura. */
export default function ValorLote({ total, procesado = false, sobreAzul = false }: Props) {
  const suave = `text-sm ${sobreAzul ? 'text-white/80' : 'text-gris'}`
  const notas: string[] = []
  if (total.completas > 0)
    notas.push(`${total.completas.toLocaleString('es-CO')} factura${total.completas === 1 ? '' : 's'}`)
  if (total.compartido > 0) notas.push(`ya descuenta ${formatoPesos.format(total.compartido)} de copagos`)

  return (
    <div className={sobreAzul ? 'flex flex-wrap items-end gap-x-5 gap-y-2' : ''}>
      <div>
        <p className={suave}>{procesado ? 'Valor listo para radicar' : 'Valor a radicar'}</p>
        <p className={`leading-tight font-bold tracking-tight tabular-nums ${sobreAzul ? 'text-4xl sm:text-[2.75rem]' : 'text-3xl'}`}>
          {formatoPesos.format(total.aRadicar)}
        </p>
      </div>
      <div className={sobreAzul ? 'pb-1' : ''}>
        {notas.length > 0 && <p className={suave}>{notas.join(', ')}</p>}
        {total.incompletas > 0 && (
          <p className={`mt-1 w-fit rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums ${sobreAzul ? 'bg-[#ffdad6] text-[#8c1d18]' : 'bg-falta text-sobre-falta'}`}>
            {formatoPesos.format(total.porCompletar)} en {total.incompletas.toLocaleString('es-CO')} factura
            {total.incompletas === 1 ? '' : 's'} por completar
          </p>
        )}
        {total.sinValor > 0 && (
          <p className={`mt-2 ${suave}`}>
            {total.sinValor.toLocaleString('es-CO')} factura
            {total.sinValor === 1 ? '' : 's'} sin XML: su valor no se suma.
          </p>
        )}
      </div>
    </div>
  )
}
