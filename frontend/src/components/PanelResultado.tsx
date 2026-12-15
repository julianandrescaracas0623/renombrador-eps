import { useState } from 'react'
import type { ResumenArchivo } from '../api'
import { AVISOS } from '../avisos'
import { IconCheck, IconCheckCirculo, IconCopiar, IconWarning } from '../icons'
import { copiarAlPortapapeles } from '../portapapeles'

interface Props {
  resumen: ResumenArchivo[]
  compacto?: boolean
}

function sumar(resumen: ResumenArchivo[], campo: 'facturas_totales' | 'zips_generados' | 'archivos_omitidos'): number | null {
  const conCampo = resumen.filter((r) => typeof r[campo] === 'number')
  return conCampo.length > 0 ? conCampo.reduce((acc, r) => acc + (r[campo] ?? 0), 0) : null
}

export default function PanelResultado({ resumen, compacto = false }: Props) {
  const [copiado, setCopiado] = useState<{ campo: string; ok: boolean } | null>(null)

  const totalPdfs = resumen.reduce((acc, r) => acc + (r.pdfs_totales ?? 0), 0)
  const totalRenombrados = resumen.reduce((acc, r) => acc + (r.pdfs_renombrados ?? 0), 0)
  const totalConflictos = resumen.reduce((acc, r) => acc + (r.conflictos_duplicados ?? 0), 0)
  const totalFacturas = sumar(resumen, 'facturas_totales')
  const totalZips = sumar(resumen, 'zips_generados')
  const totalOmitidos = sumar(resumen, 'archivos_omitidos')

  const avisos = AVISOS.map((aviso) => {
    const afectados = resumen.filter((item) => (item[aviso.campo] ?? []).length > 0)
    const total = afectados.reduce((acc, item) => acc + (item[aviso.campo] ?? []).length, 0)
    return { ...aviso, afectados, total }
  }).filter((a) => a.total > 0)

  const estadisticas: { etiqueta: string; valor: number; alerta?: boolean }[] = [
    { etiqueta: resumen.length === 1 ? 'ZIP subido' : 'ZIP subidos', valor: resumen.length },
    ...(totalFacturas !== null ? [{ etiqueta: 'Facturas', valor: totalFacturas }] : []),
    { etiqueta: 'PDF encontrados', valor: totalPdfs },
    { etiqueta: 'Renombrados', valor: totalRenombrados },
    ...(totalZips !== null ? [{ etiqueta: 'ZIP por factura', valor: totalZips }] : []),
    { etiqueta: 'Duplicados', valor: totalConflictos, alerta: totalConflictos > 0 },
  ]

  async function copiarLista(campo: string, lista: string[]) {
    const ok = await copiarAlPortapapeles(lista.join('\n'))
    setCopiado({ campo, ok })
    setTimeout(() => setCopiado((actual) => (actual?.campo === campo ? null : actual)), 2500)
  }

  return (
    <div className={`resultado ${compacto ? 'resultado-compacto' : ''}`}>
      <p className="sr-only" role="status">
        {copiado ? (copiado.ok ? 'Lista copiada al portapapeles.' : 'No se pudo copiar la lista.') : ''}
      </p>
      <dl className="estadisticas">
        {estadisticas.map((e) => (
          <div key={e.etiqueta} className={`estadistica ${e.alerta ? 'estadistica-alerta' : ''}`}>
            <dt>{e.etiqueta}</dt>
            <dd>{e.valor.toLocaleString('es-CO')}</dd>
          </div>
        ))}
      </dl>

      {avisos.length === 0 ? (
        <p className="resultado-ok">
          <IconCheckCirculo size={18} />
          Sin observaciones: no se detectaron facturas incompletas.
        </p>
      ) : (
        <div className="avisos">
          {avisos.map(({ campo, titulo, ayuda, afectados, total }) => {
            const lista = afectados.flatMap((item) => item[campo] ?? [])
            return (
              <section className="aviso" key={campo} aria-label={titulo}>
                <header className="aviso-encabezado">
                  <span className="aviso-icono">
                    <IconWarning size={16} />
                  </span>
                  <h4>{titulo}</h4>
                  <span className="insignia insignia-alerta">{total}</span>
                  <button
                    type="button"
                    className="boton-texto aviso-copiar"
                    onClick={() => void copiarLista(campo, lista)}
                  >
                    {copiado?.campo === campo && copiado.ok ? <IconCheck size={13} /> : <IconCopiar size={13} />}
                    {copiado?.campo === campo ? (copiado.ok ? 'Copiado' : 'No se pudo copiar') : 'Copiar lista'}
                  </button>
                </header>
                <p className="aviso-ayuda">{ayuda}</p>
                {afectados.map((item, indice) => (
                  <div className="aviso-grupo" key={`${indice}-${item.archivo}`}>
                    {resumen.length > 1 && <span className="aviso-archivo">{item.archivo}</span>}
                    <ul className="chips">
                      {(item[campo] ?? []).map((factura, i) => (
                        <li key={`${factura}-${i}`} className="chip">
                          {factura}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            )
          })}
        </div>
      )}

      <details className="detalle-archivos">
        <summary>Detalle por archivo ({resumen.length})</summary>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Archivo</th>
                <th scope="col" className="numero">PDF</th>
                <th scope="col" className="numero">Renombrados</th>
                {totalFacturas !== null && <th scope="col" className="numero">Facturas</th>}
                {totalZips !== null && <th scope="col" className="numero">ZIP generados</th>}
                {totalOmitidos !== null && <th scope="col" className="numero">Omitidos</th>}
                <th scope="col" className="numero">Duplicados</th>
                <th scope="col">EPI omitidos</th>
              </tr>
            </thead>
            <tbody>
              {resumen.map((item, indice) => (
                <tr key={`${indice}-${item.archivo}`}>
                  <th scope="row" className="tabla-archivo">{item.archivo}</th>
                  <td className="numero">{item.pdfs_totales ?? 0}</td>
                  <td className="numero">{item.pdfs_renombrados ?? 0}</td>
                  {totalFacturas !== null && <td className="numero">{item.facturas_totales ?? '—'}</td>}
                  {totalZips !== null && <td className="numero">{item.zips_generados ?? '—'}</td>}
                  {totalOmitidos !== null && (
                    <td className="numero" title="XML, CUV u otros archivos que esta aseguradora no recibe">
                      {item.archivos_omitidos ?? '—'}
                    </td>
                  )}
                  <td className="numero">{item.conflictos_duplicados ?? 0}</td>
                  <td>{item.epi_omitidos ? 'Sí' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalOmitidos !== null && totalOmitidos > 0 && (
          <p className="nota">
            {totalOmitidos.toLocaleString('es-CO')} archivo{totalOmitidos === 1 ? '' : 's'} (XML, CUV u otros) no se
            incluyeron porque esta aseguradora solo recibe PDF y RIPS JSON.
          </p>
        )}
      </details>
    </div>
  )
}
