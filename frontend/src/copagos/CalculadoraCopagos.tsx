import { useEffect, useRef, useState } from 'react'
import { boton, panel } from '../estilos'
import { IconCopiar } from '../icons'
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
      className="mx-auto w-full max-w-[96rem] px-4 py-5 lg:px-7 lg:py-6"
    >
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(20rem,26rem)_1fr]">
        <form
          className={`${panel} space-y-6 px-5 py-6 lg:px-7`}
          onSubmit={(e) => e.preventDefault()}
          aria-labelledby="titulo-copagos"
          noValidate
        >
          <div>
            <h1 id="titulo-copagos" tabIndex={-1} className="text-2xl leading-tight font-bold tracking-tight focus:outline-none">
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

          <p className="rounded-xl bg-mesa px-4 py-3 text-sm text-gris">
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
          className={`${panel} overflow-hidden`}
          aria-labelledby="copagos-resultado-titulo"
        >
          <div className="fondo-marca px-5 py-6 text-white [--accion:#ffffff] lg:px-8">
          <h2 id="copagos-resultado-titulo" className="text-white/80">
            Porcentaje de copago
          </h2>

          <div className="mt-1 flex flex-wrap items-center gap-x-8 gap-y-3">
            <p
              className="text-6xl leading-tight font-bold tracking-tighter tabular-nums"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {porcentajeTexto ? `${porcentajeTexto} %` : <span className="text-white/50">–</span>}
            </p>
            {ok && (
              <button type="button" className={boton.claro} onClick={() => void copiarPorcentaje()}>
                <IconCopiar size={17} />
                {copiado === 'ok' ? 'Porcentaje copiado' : 'Copiar porcentaje'}
              </button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {copiado === 'ok' ? `Se copió ${porcentajeTexto} al portapapeles.` : ''}
          </p>
          {copiado === 'error' && (
            <p className="mt-2 w-fit rounded-lg bg-[#ffdad6] px-3 py-1.5 font-semibold text-[#8c1d18]" role="alert">
              No se pudo copiar. Selecciona el porcentaje y cópialo manualmente.
            </p>
          )}

          <div
            className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-white/15"
            role="img"
            aria-label={
              ok
                ? `Paciente ${porcentajeTexto} %, aseguradora ${formatearPorcentaje(ok.porcentajeAseguradora)} %`
                : 'Sin valores todavía'
            }
          >
            {ok && (
              <>
                <span className="bg-[#6cc8ff] transition-[width] duration-300" style={{ width: `${ok.porcentajeCopago}%` }} />
                <span className="flex-1 bg-white/35" />
              </>
            )}
          </div>
          </div>

          <div className="px-5 py-5 lg:px-8">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">Reparto del valor del servicio</caption>
            <thead>
              <tr className="border-b border-linea text-sm text-gris *:py-2.5 *:font-medium">
                <th scope="col">Concepto</th>
                <th scope="col" className="text-right">Valor</th>
                <th scope="col" className="w-32 text-right">Porcentaje</th>
              </tr>
            </thead>
            <tbody>
              <tr className="h-13 border-b border-linea">
                <th scope="row" className="font-normal">
                  <span className="mr-2.5 inline-block size-3 rounded-full bg-accion" aria-hidden="true" />
                  Paga el paciente
                </th>
                <td className="text-right whitespace-nowrap">{ok ? `$ ${formatearPesos(ok.copago)}` : vacio}</td>
                <td className="text-right whitespace-nowrap">{ok ? `${porcentajeTexto} %` : vacio}</td>
              </tr>
              <tr className="h-13 border-b border-linea">
                <th scope="row" className="font-normal">
                  <span className="mr-2.5 inline-block size-3 rounded-full bg-accion/30" aria-hidden="true" />
                  Cubre la aseguradora
                </th>
                <td className="text-right whitespace-nowrap">{ok ? `$ ${formatearPesos(ok.valorAseguradora)}` : vacio}</td>
                <td className="text-right whitespace-nowrap">{ok ? `${formatearPorcentaje(ok.porcentajeAseguradora)} %` : vacio}</td>
              </tr>
              <tr className="h-13 font-bold">
                <th scope="row">Valor del servicio</th>
                <td className="text-right whitespace-nowrap">{ok ? `$ ${formatearPesos(ok.servicio)}` : vacio}</td>
                <td className="text-right whitespace-nowrap">{ok ? '100 %' : vacio}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-5 max-w-[65ch] text-gris">
            {ok ? (
              <>
                Verificación: $ {formatearPesos(ok.servicio)} × {porcentajeTexto} % = $ {formatearPesos(ok.verificacion)}
                {!ok.coincide && (
                  <span className="ml-2 rounded-lg bg-falta px-2 py-0.5 font-semibold text-sobre-falta">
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
          </div>
        </section>
      </div>
    </section>
  )
}
