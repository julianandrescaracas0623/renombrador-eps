import type { ResumenArchivo } from '../api'
import { AVISOS } from '../avisos'
import { resumenPlegable } from '../estilos'
import type { TotalLote } from '../valores'
import ListaAvisos from './ListaAvisos'
import ValorLote from './ValorLote'

interface Props {
  resumen: ResumenArchivo[]
  total?: TotalLote
}

function sumar(resumen: ResumenArchivo[], campo: 'facturas_totales' | 'zips_generados' | 'archivos_omitidos'): number | null {
  const conCampo = resumen.filter((r) => typeof r[campo] === 'number')
  return conCampo.length > 0 ? conCampo.reduce((acc, r) => acc + (r[campo] ?? 0), 0) : null
}

export default function PanelResultado({ resumen, total }: Props) {
  const totalPdfs = resumen.reduce((acc, r) => acc + (r.pdfs_totales ?? 0), 0)
  const totalRenombrados = resumen.reduce((acc, r) => acc + (r.pdfs_renombrados ?? 0), 0)
  const totalConflictos = resumen.reduce((acc, r) => acc + (r.conflictos_duplicados ?? 0), 0)
  const totalFacturas = sumar(resumen, 'facturas_totales')
  const totalZips = sumar(resumen, 'zips_generados')
  const totalOmitidos = sumar(resumen, 'archivos_omitidos')

  const avisos = AVISOS.map((aviso) => {
    const afectados = resumen.filter((item) => (item[aviso.campo] ?? []).length > 0)
    return {
      ...aviso,
      // Los avisos del lote completo llegan en el primer ZIP: nombrarlo confundiría
      grupos: afectados.map((item) => ({
        archivo: afectados.length > 1 ? item.archivo : null,
        lista: item[aviso.campo] ?? [],
      })),
    }
  }).filter((a) => a.grupos.length > 0)

  const cifras: { etiqueta: string; valor: number }[] = [
    { etiqueta: resumen.length === 1 ? 'ZIP subido' : 'ZIP subidos', valor: resumen.length },
    ...(totalFacturas !== null ? [{ etiqueta: 'Facturas', valor: totalFacturas }] : []),
    { etiqueta: 'PDF encontrados', valor: totalPdfs },
    { etiqueta: 'PDF renombrados', valor: totalRenombrados },
    ...(totalZips !== null ? [{ etiqueta: 'ZIP por factura', valor: totalZips }] : []),
    { etiqueta: 'Duplicados', valor: totalConflictos },
  ]

  return (
    <div className="space-y-6">
      {total && <ValorLote total={total} procesado />}
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2.5">
        {cifras.map((c) => (
          <div key={c.etiqueta} className="flex flex-col-reverse justify-end rounded-xl bg-mesa px-3.5 py-3">
            <dt className="text-sm text-gris">{c.etiqueta}</dt>
            <dd className="text-2xl leading-tight font-bold tracking-tight tabular-nums">{c.valor.toLocaleString('es-CO')}</dd>
          </div>
        ))}
      </dl>

      {avisos.length > 0 ? <ListaAvisos avisos={avisos} abiertos /> : <p>No se detectaron facturas incompletas.</p>}

      <details className="group">
        <summary className={resumenPlegable}>Detalle por ZIP</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="nombre w-full text-left text-sm">
            <thead>
              <tr className="border-b border-linea text-gris *:py-2 *:pr-4 *:font-medium">
                <th scope="col">ZIP</th>
                <th scope="col" className="text-right">PDF</th>
                <th scope="col" className="text-right">Renombrados</th>
                {totalOmitidos !== null && <th scope="col" className="text-right">Omitidos</th>}
                <th scope="col" className="text-right">Duplicados</th>
                <th scope="col">EPI sin renombrar</th>
              </tr>
            </thead>
            <tbody>
              {resumen.map((item, indice) => (
                <tr key={`${indice}-${item.archivo}`} className="border-b border-linea *:py-1.5 *:pr-4">
                  <th scope="row" className="font-normal">{item.archivo}</th>
                  <td className="text-right">{item.pdfs_totales ?? 0}</td>
                  <td className="text-right">{item.pdfs_renombrados ?? 0}</td>
                  {totalOmitidos !== null && <td className="text-right">{item.archivos_omitidos ?? '–'}</td>}
                  <td className="text-right">{item.conflictos_duplicados ?? 0}</td>
                  <td>{item.epi_omitidos ? 'Sí' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalOmitidos !== null && totalOmitidos > 0 && (
          <p className="mt-3 text-sm text-gris">
            {totalOmitidos.toLocaleString('es-CO')} archivo{totalOmitidos === 1 ? '' : 's'} (XML u otros) no se incluyeron
            porque esta aseguradora no los recibe.
          </p>
        )}
      </details>
    </div>
  )
}
