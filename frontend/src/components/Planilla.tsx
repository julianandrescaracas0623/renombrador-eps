import { useState } from 'react'
import type { Previsualizacion } from '../api'
import { AVISOS, problemas } from '../avisos'
import { boton } from '../estilos'
import { IconCheck, IconWarning } from '../icons'
import type { ValorFactura } from '../valores'
import { formatoPesos } from '../valores'
import ListaAvisos from './ListaAvisos'

/** Columnas de conteo y el texto de "faltantes" del servidor que las marca. */
const COLUMNAS: { clave: 'pdf' | 'rips' | 'cuv' | 'xml'; titulo: string; falta: string }[] = [
  { clave: 'pdf', titulo: 'PDF', falta: 'Soportes PDF' },
  { clave: 'rips', titulo: 'RIPS', falta: 'RIPS' },
  { clave: 'cuv', titulo: 'CUV', falta: 'CUV' },
  { clave: 'xml', titulo: 'XML', falta: 'XML' },
]

const MIN_FILAS = 12

export default function Planilla({
  datos,
  valores,
}: {
  datos: Previsualizacion
  /** null mientras se leen los XML */
  valores: Record<string, ValorFactura> | null
}) {
  const [todas, setTodas] = useState(false)

  function valorDe(factura: string) {
    if (valores === null) return '…'
    const v = valores[factura.toUpperCase()]
    return v ? formatoPesos.format(v.valor) : <span className="text-gris">Sin XML</span>
  }

  const filas = datos.facturas.map((f) => ({ ...f, problema: problemas(f, datos) }))
  // Primero lo que hay que resolver
  const ordenadas = [...filas.filter((f) => f.problema), ...filas.filter((f) => !f.problema)]
  const visibles = todas ? ordenadas : ordenadas.slice(0, Math.max(MIN_FILAS, filas.filter((f) => f.problema).length))
  // Una columna sin archivos y que nadie exige (el XML en Sura o Coomeva) solo confundiría
  const columnas = COLUMNAS.filter((c) => datos.facturas.some((f) => f[c.clave] > 0 || f.faltantes.includes(c.falta)))
  const avisos = AVISOS.map((a) => ({
    ...a,
    grupos: [{ archivo: null, lista: datos.avisos[a.campo as keyof typeof datos.avisos] ?? [] }],
  })).filter((a) => a.grupos[0].lista.length > 0)

  return (
    <div className="space-y-6">
      {avisos.length > 0 && <ListaAvisos avisos={avisos} />}

      <div className="overflow-x-auto">
        <table className="nombre w-full text-left [overflow-wrap:normal]">
          <caption className="sr-only">Facturas del lote y archivos que trae cada una</caption>
          <thead>
            <tr className="border-b border-linea text-sm text-gris">
              <th scope="col" className="py-2.5 pr-3 font-medium">Factura</th>
              {columnas.map((c) => (
                <th key={c.clave} scope="col" className="px-1.5 py-2.5 text-right font-medium sm:w-18 sm:px-3">
                  {c.titulo}
                </th>
              ))}
              <th scope="col" className="px-1.5 py-2.5 text-right font-medium sm:px-3">
                Valor
              </th>
              <th scope="col" className="py-2.5 pl-4 font-medium sm:pl-8">Estado</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.factura} className="h-11 border-b border-linea transition-colors last:border-b-0 hover:bg-mesa/70">
                <th scope="row" className="pr-3 font-semibold">{f.factura}</th>
                {columnas.map((c) => {
                  const falta = f.faltantes.includes(c.falta)
                  return (
                    <td
                      key={c.clave}
                      className={`px-1.5 text-right sm:px-3 ${falta ? 'font-semibold text-sobre-falta' : f[c.clave] === 0 ? 'text-gris' : ''}`}
                    >
                      {falta ? 'Falta' : f[c.clave]}
                    </td>
                  )
                })}
                <td className={`px-1.5 text-right whitespace-nowrap sm:px-3 ${f.problema ? 'text-gris' : ''}`}>
                  {valorDe(f.factura)}
                </td>
                <td className="py-1.5 pl-4 sm:pl-8">
                  {f.problema ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-falta py-1 pr-3 pl-2 text-sm leading-5 font-semibold text-sobre-falta">
                      <IconWarning size={15} />
                      {f.problema}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accion/10 py-1 pr-3 pl-2 text-sm leading-5 font-medium text-accion-fuerte">
                      <IconCheck size={14} /> Completa
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ordenadas.length > visibles.length && (
          <button type="button" className={`${boton.texto} mt-4`} onClick={() => setTodas(true)}>
            Mostrar las {ordenadas.length.toLocaleString('es-CO')} facturas
          </button>
        )}
      </div>
    </div>
  )
}
