import { useEffect, useRef, useState } from 'react'
import { boton } from '../estilos'
import { copiarAlPortapapeles } from '../portapapeles'
import CampoPesos from './CampoPesos'
import { calcularCopago, formatearPesos, formatearPorcentaje } from './calculo'

interface Props {
  activa: boolean
}

export default function CalculadoraCopagos({ activa }: Props) {
  const [servicio, setServicio] = useState<number | null>(null)
  const [copago, setCopago] = useState<number | null>(null)
  const [copiado, setCopiado] = useState<'ok' | 'error' | null>(null)
  const temporizador = useRef<number | undefined>(undefined)

  const resultado = calcularCopago(servicio, copago)
  const ok = resultado.estado === 'ok' ? resultado : null
  const errorServicio = resultado.estado === 'error' && resultado.campo === 'servicio' ? resultado.mensaje : null
  const errorCopago = resultado.estado === 'error' && resultado.campo === 'copago' ? resultado.mensaje : null

  useEffect(() => () => window.clearTimeout(temporizador.current), [])

  function limpiar() {
    setServicio(null)
    setCopago(null)
    setCopiado(null)
    document.getElementById('copago-servicio')?.focus()
  }

  async function copiarPorcentaje() {
    if (!ok) return
    const exito = await copiarAlPortapapeles(formatearPorcentaje(ok.porcentajeCopago))
    setCopiado(exito ? 'ok' : 'error')
    window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => setCopiado(null), 2200)
  }

  const porcentajeTexto = ok ? formatearPorcentaje(ok.porcentajeCopago) : null

  const vacio = <span className="text-gris">–</span>

  return (
    <section
      hidden={!activa}
      aria-labelledby="titulo-copagos"
      className="mx-auto w-full max-w-[100rem] px-4 py-6 lg:px-8 lg:pb-8"
    >
      <div className="grid rounded-md bg-hoja lg:grid-cols-[minmax(20rem,28rem)_1fr]">
        <form
          className="space-y-6 px-5 py-7 lg:px-8"
          onSubmit={(e) => e.preventDefault()}
          aria-labelledby="titulo-copagos"
          noValidate
        >
          <div>
            <h1 id="titulo-copagos" tabIndex={-1} className="text-2xl leading-tight font-bold focus:outline-none">
              Copago de medicina prepagada
            </h1>
            <p className="mt-1 text-gris">Qué parte del servicio paga el paciente y cuánto cubre la aseguradora.</p>
          </div>

          <CampoPesos
            id="copago-servicio"
            etiqueta="Valor del servicio"
            ayuda="Valor total del servicio prestado."
            valor={servicio}
            onCambiar={setServicio}
            placeholder="386.309"
            error={errorServicio}
          />
          <CampoPesos
            id="copago-paciente"
            etiqueta="Valor que paga el paciente"
            ayuda="Copago que cancela el paciente."
            valor={copago}
            onCambiar={setCopago}
            placeholder="87.798"
            error={errorCopago}
          />

          <p className="border-t border-linea pt-4 text-sm text-gris">
            Porcentaje = valor que paga el paciente ÷ valor del servicio × 100
          </p>

          <button
            type="button"
            className={`${boton.secundario} w-full`}
            onClick={limpiar}
            disabled={servicio === null && copago === null}
          >
            Borrar valores
          </button>
        </form>

        <section
          className="border-t border-linea px-5 py-7 lg:border-t-0 lg:border-l lg:px-12"
          aria-labelledby="copagos-resultado-titulo"
        >
          <h2 id="copagos-resultado-titulo" className="font-semibold">
            Porcentaje de copago
          </h2>

          <div className="mt-1 flex flex-wrap items-center gap-x-8 gap-y-3">
            <p
              className="text-6xl leading-tight font-bold tracking-tight font-stretch-90% tabular-nums"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {porcentajeTexto ? `${porcentajeTexto} %` : vacio}
            </p>
            {ok && (
              <button type="button" className={boton.primario} onClick={() => void copiarPorcentaje()}>
                {copiado === 'ok' ? 'Porcentaje copiado' : 'Copiar porcentaje'}
              </button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {copiado === 'ok' ? `Se copió ${porcentajeTexto} al portapapeles.` : ''}
          </p>
          {copiado === 'error' && (
            <p className="mt-2 font-semibold text-sobre-falta" role="alert">
              No se pudo copiar. Selecciona el porcentaje y cópialo manualmente.
            </p>
          )}

          <div
            className="mt-6 flex h-3 max-w-2xl gap-0.5 overflow-hidden rounded-xs bg-mesa"
            role="img"
            aria-label={
              ok
                ? `Paciente ${porcentajeTexto} %, aseguradora ${formatearPorcentaje(ok.porcentajeAseguradora)} %`
                : 'Sin valores todavía'
            }
          >
            {ok && (
              <>
                <span className="bg-accion" style={{ width: `${ok.porcentajeCopago}%` }} />
                <span className="flex-1 bg-accion/30" />
              </>
            )}
          </div>

          <table className="mt-4 w-full max-w-2xl text-left tabular-nums">
            <caption className="sr-only">Reparto del valor del servicio</caption>
            <thead>
              <tr className="border-b-2 border-tinta *:py-2 *:font-semibold">
                <th scope="col">Concepto</th>
                <th scope="col" className="text-right">Valor</th>
                <th scope="col" className="w-32 text-right">Porcentaje</th>
              </tr>
            </thead>
            <tbody>
              <tr className="h-11 border-b border-linea">
                <th scope="row" className="font-normal">
                  <span className="mr-2.5 inline-block size-3 rounded-xs bg-accion" aria-hidden="true" />
                  Paga el paciente
                </th>
                <td className="text-right">{ok ? `$ ${formatearPesos(ok.copago)}` : vacio}</td>
                <td className="text-right">{ok ? `${porcentajeTexto} %` : vacio}</td>
              </tr>
              <tr className="h-11 border-b border-linea">
                <th scope="row" className="font-normal">
                  <span className="mr-2.5 inline-block size-3 rounded-xs bg-accion/30" aria-hidden="true" />
                  Cubre la aseguradora
                </th>
                <td className="text-right">{ok ? `$ ${formatearPesos(ok.valorAseguradora)}` : vacio}</td>
                <td className="text-right">{ok ? `${formatearPorcentaje(ok.porcentajeAseguradora)} %` : vacio}</td>
              </tr>
              <tr className="h-11 font-bold">
                <th scope="row">Valor del servicio</th>
                <td className="text-right">{ok ? `$ ${formatearPesos(ok.servicio)}` : vacio}</td>
                <td className="text-right">{ok ? '100 %' : vacio}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-5 max-w-[65ch] text-gris">
            {ok ? (
              <>
                Verificación: $ {formatearPesos(ok.servicio)} × {porcentajeTexto} % = $ {formatearPesos(ok.verificacion)}
                {!ok.coincide && (
                  <span className="ml-2 rounded-xs bg-falta px-1.5 font-semibold text-sobre-falta">
                    No coincide con el copago
                  </span>
                )}
              </>
            ) : resultado.estado === 'error' ? (
              'Corrige los valores para ver el resultado.'
            ) : (
              'Escribe los dos valores. El resultado se calcula al instante.'
            )}
          </p>
        </section>
      </div>
    </section>
  )
}
