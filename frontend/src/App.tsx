import { useEffect, useRef, useState } from 'react'
import BotonTema from './components/BotonTema'
import type { Tema } from './components/BotonTema'
import Enlace from './components/Enlace'
import CalculadoraCopagos from './copagos/CalculadoraCopagos'
import NoEncontrada from './paginas/NoEncontrada'
import Renombrador from './paginas/Renombrador'
import { useRuta } from './router'

function obtenerTemaInicial(): Tema {
  try {
    const guardado = localStorage.getItem('tema')
    if (guardado === 'light' || guardado === 'dark') return guardado
  } catch {
    // localStorage no disponible (ej. navegación privada): se ignora
  }

  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark'
  return 'light'
}

const RUTAS = [
  { ruta: '/', titulo: 'Renombrador', documento: 'Renombrador de soportes · Renombrador EPS' },
  { ruta: '/copagos', titulo: 'Copagos', documento: 'Calculadora de copagos · Renombrador EPS' },
] as const

export default function App() {
  const [tema, setTema] = useState<Tema>(obtenerTemaInicial)
  // Espacio de la barra donde cada página pone sus propias acciones (ej. Historial)
  const [acciones, setAcciones] = useState<HTMLElement | null>(null)
  const ruta = useRuta()
  const contenidoRef = useRef<HTMLElement>(null)
  const primeraCarga = useRef(true)

  const actual = RUTAS.find((r) => r.ruta === ruta)

  useEffect(() => {
    document.documentElement.dataset.theme = tema

    try {
      localStorage.setItem('tema', tema)
    } catch {
      // localStorage no disponible: la preferencia solo dura la sesión
    }
  }, [tema])

  // Al cambiar de ruta: título de la pestaña y foco en el encabezado de la página
  useEffect(() => {
    document.title = actual?.documento ?? 'Página no encontrada · Renombrador EPS'

    if (primeraCarga.current) {
      primeraCarga.current = false
      return
    }
    contenidoRef.current?.querySelector<HTMLElement>('section:not([hidden]) h1')?.focus()
  }, [actual])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        className="sr-only z-50 rounded-sm bg-hoja px-4 py-2 font-semibold text-tinta focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        href="#contenido"
      >
        Saltar al contenido
      </a>

      <header className="bg-barra text-white [--accion:#ffffff]">
        <div className="mx-auto flex max-w-[100rem] flex-wrap items-end gap-x-2 px-4 sm:gap-x-10 pt-3 lg:px-8">
          <p className="pb-3 text-lg leading-7 font-bold font-stretch-110%">Renombrador EPS</p>

          <nav aria-label="Módulos" className="order-last basis-full sm:order-none sm:basis-auto">
            <ul className="flex gap-1">
              {RUTAS.map(({ ruta: destino, titulo }) => (
                <li key={destino}>
                  <Enlace
                    href={destino}
                    className="block rounded-t-md px-5 py-2.5 font-semibold text-white/85 hover:bg-white/12 hover:text-white focus-visible:-outline-offset-3 aria-[current=page]:bg-mesa aria-[current=page]:text-tinta"
                    aria-current={destino === ruta ? 'page' : undefined}
                  >
                    {titulo}
                  </Enlace>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center pb-2 sm:gap-2">
            <div ref={setAcciones} />
            <BotonTema tema={tema} onAlternar={() => setTema((t) => (t === 'light' ? 'dark' : 'light'))} />
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col focus:outline-none" id="contenido" ref={contenidoRef} tabIndex={-1}>
        {/* Las dos páginas quedan montadas para no perder el lote ni un proceso en curso al navegar */}
        <Renombrador activa={ruta === '/'} barra={acciones} />
        <CalculadoraCopagos activa={ruta === '/copagos'} />
        {!actual && <NoEncontrada />}
      </main>
    </div>
  )
}
