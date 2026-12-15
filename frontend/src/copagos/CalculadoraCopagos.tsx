import { useEffect, useRef, useState } from 'react'
import { IconCalculadora, IconCheck, IconCheckCirculo, IconCopiar, IconInfo, IconLimpiar, IconWarning } from '../icons'
import { copiarAlPortapapeles } from '../portapapeles'
import CampoPesos from './CampoPesos'
import { calcularCopago, formatearPesos, formatearPorcentaje } from './calculo'
import './copagos.css'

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

  return (
    <section className="pagina" hidden={!activa} aria-labelledby="titulo-copagos">
      <header className="pagina-encabezado">
        <div className="pagina-encabezado-texto">
          <p className="sobretitulo">Medicina prepagada</p>
          <h1 id="titulo-copagos" tabIndex={-1}>
            Calculadora de copagos
          </h1>
          <p className="pagina-descripcion">
            Calcula qué porcentaje del servicio paga el paciente y cuánto cubre la aseguradora.
          </p>
        </div>
      </header>

      <div className="copagos-grid">
        <form
          className="tarjeta copagos-formulario"
          onSubmit={(e) => e.preventDefault()}
          aria-labelledby="copagos-datos-titulo"
          noValidate
        >
          <header className="copagos-tarjeta-encabezado">
            <span className="copagos-icono" aria-hidden="true">
              <IconCalculadora size={18} />
            </span>
            <h2 id="copagos-datos-titulo">Datos del servicio</h2>
          </header>

          <CampoPesos
            id="copago-servicio"
            etiqueta="Valor del servicio"
            ayuda="Valor total del servicio prestado."
            valor={servicio}
            onCambiar={setServicio}
            placeholder="Ej. 386.309"
            error={errorServicio}
          />
          <CampoPesos
            id="copago-paciente"
            etiqueta="Valor que paga el paciente"
            ayuda="Copago que cancela el paciente."
            valor={copago}
            onCambiar={setCopago}
            placeholder="Ej. 87.798"
            error={errorCopago}
          />

          <p className="copagos-formula">
            <IconInfo size={15} />
            <span>
              Porcentaje = <strong>valor que paga el paciente</strong> ÷ <strong>valor del servicio</strong> × 100
            </span>
          </p>

          <div className="copagos-acciones">
            <button
              type="button"
              className="boton boton-secundario"
              onClick={limpiar}
              disabled={servicio === null && copago === null}
            >
              <IconLimpiar size={15} /> Limpiar
            </button>
          </div>
        </form>

        <section
          className={`tarjeta copagos-resultado ${ok ? 'con-resultado' : ''}`}
          aria-labelledby="copagos-resultado-titulo"
        >
          <h2 id="copagos-resultado-titulo" className="copagos-resultado-etiqueta">
            Porcentaje de copago
          </h2>

          <p className="copagos-porcentaje" role="status" aria-live="polite" aria-atomic="true">
            {porcentajeTexto ? (
              <>
                {porcentajeTexto}
                <span className="copagos-porcentaje-signo"> %</span>
              </>
            ) : (
              <span className="copagos-porcentaje-vacio">—</span>
            )}
          </p>

          {ok ? (
            <>
              <button
                type="button"
                className={`boton ${copiado === 'ok' ? 'boton-exito' : 'boton-primario'} copagos-copiar`}
                onClick={() => void copiarPorcentaje()}
              >
                {copiado === 'ok' ? <IconCheck size={15} /> : <IconCopiar size={15} />}
                {copiado === 'ok' ? 'Porcentaje copiado' : 'Copiar porcentaje'}
              </button>
              <p className="sr-only" aria-live="polite">
                {copiado === 'ok' ? `Se copió ${porcentajeTexto} al portapapeles.` : ''}
              </p>
              {copiado === 'error' && (
                <p className="campo-error" role="alert">
                  No se pudo copiar. Selecciona el porcentaje y cópialo manualmente.
                </p>
              )}

              <div
                className="reparto"
                role="img"
                aria-label={`Paciente ${porcentajeTexto} %, aseguradora ${formatearPorcentaje(ok.porcentajeAseguradora)} %`}
              >
                <span className="reparto-paciente" style={{ width: `${ok.porcentajeCopago}%` }} />
                <span className="reparto-aseguradora" style={{ width: `${ok.porcentajeAseguradora}%` }} />
              </div>

              <dl className="reparto-leyenda">
                <div>
                  <dt>
                    <span className="punto punto-paciente" aria-hidden="true" />
                    Paga el paciente
                  </dt>
                  <dd>
                    <span className="reparto-valor">$ {formatearPesos(ok.copago)}</span>
                    <span className="reparto-porcentaje">{porcentajeTexto} %</span>
                  </dd>
                </div>
                <div>
                  <dt>
                    <span className="punto punto-aseguradora" aria-hidden="true" />
                    Cubre la aseguradora
                  </dt>
                  <dd>
                    <span className="reparto-valor">$ {formatearPesos(ok.valorAseguradora)}</span>
                    <span className="reparto-porcentaje">{formatearPorcentaje(ok.porcentajeAseguradora)} %</span>
                  </dd>
                </div>
              </dl>

              <div className={`verificacion ${ok.coincide ? '' : 'verificacion-alerta'}`}>
                {ok.coincide ? <IconCheckCirculo size={17} /> : <IconWarning size={16} />}
                <div>
                  <p className="verificacion-titulo">Verificación</p>
                  <p className="verificacion-formula">
                    $ {formatearPesos(ok.servicio)} × {porcentajeTexto} % = $ {formatearPesos(ok.verificacion)}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <p className="copagos-vacio">
              {resultado.estado === 'error'
                ? 'Corrige los valores para ver el resultado.'
                : 'Escribe el valor del servicio y lo que paga el paciente. El resultado se calcula al instante.'}
            </p>
          )}
        </section>
      </div>
    </section>
  )
}
