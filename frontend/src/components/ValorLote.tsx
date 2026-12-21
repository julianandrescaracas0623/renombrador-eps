import type { TotalLote } from '../valores'
import { formatoPesos } from '../valores'

interface Props {
  total: TotalLote
  /** En el resultado ya no se habla de "a radicar" sino de lo procesado */
  procesado?: boolean
}

/** Valor del lote según el XML de cada factura. */
export default function ValorLote({ total, procesado = false }: Props) {
  const notas: string[] = []
  if (total.completas > 0)
    notas.push(`${total.completas.toLocaleString('es-CO')} factura${total.completas === 1 ? '' : 's'}`)
  if (total.compartido > 0) notas.push(`ya descuenta ${formatoPesos.format(total.compartido)} de copagos`)

  return (
    <div>
      <p className="text-sm text-gris">{procesado ? 'Valor listo para radicar' : 'Valor a radicar'}</p>
      <p className="text-3xl leading-tight font-bold tracking-tight tabular-nums">
        {formatoPesos.format(total.aRadicar)}
      </p>
      {notas.length > 0 && <p className="text-sm text-gris">{notas.join(', ')}</p>}
      {total.incompletas > 0 && (
        <p className="mt-2 w-fit rounded-xs bg-falta px-1.5 py-0.5 text-sm font-semibold text-sobre-falta tabular-nums">
          {formatoPesos.format(total.porCompletar)} en {total.incompletas.toLocaleString('es-CO')} factura
          {total.incompletas === 1 ? '' : 's'} por completar
        </p>
      )}
      {total.sinValor > 0 && (
        <p className="mt-2 text-sm text-gris">
          {total.sinValor.toLocaleString('es-CO')} factura
          {total.sinValor === 1 ? '' : 's'} sin XML: su valor no se suma.
        </p>
      )}
    </div>
  )
}
