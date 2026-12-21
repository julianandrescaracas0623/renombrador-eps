import { useEffect, useRef, useState } from 'react'
import BotonTema from './components/BotonTema'
import type { Tema } from './components/BotonTema'
import Enlace from './components/Enlace'
import CalculadoraCopagos from './copagos/CalculadoraCopagos'
import { opcionMenu } from './estilos'
import { IconMarca, IconPorcentaje, IconSubir } from './icons'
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
  { ruta: '/', titulo: 'Radicación', Icono: IconSubir, documento: 'Radi: cuentas médicas listas para radicar' },
  { ruta: '/copagos', titulo: 'Copagos', Icono: IconPorcentaje, documento: 'Calculadora de copagos · Radi' },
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
    document.title = actual?.documento ?? 'Página no encontrada · Radi'

    if (primeraCarga.current) {
      primeraCarga.current = false
      return
    }
    contenidoRef.current?.querySelector<HTMLElement>('section:not([hidden]) h1')?.focus()
  }, [actual])

  return (
    <div className="flex min-h-dvh flex-col lg:pl-60">
      <a
        className="sr-only z-50 rounded-lg bg-hoja px-4 py-2 font-semibold text-tinta focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        href="#contenido"
      >
        Saltar al contenido
      </a>

      {/* En pantallas grandes es una barra lateral; en las demás, la franja de arriba */}
      <header className="fondo-lateral z-20 text-white [--accion:#ffffff] lg:fixed lg:inset-y-0 lg:left-0 lg:w-60">
        <div className="flex h-full flex-wrap items-center gap-x-3 px-4 pt-3 pb-2 lg:flex-col lg:flex-nowrap lg:items-stretch lg:px-4 lg:py-6">
          <p className="flex items-center gap-3 lg:mb-8 lg:px-2">
            <span className="grid size-10 place-items-center rounded-xl bg-linear-145 from-[#38b6ff] to-[#1668d8] shadow-lg shadow-[#1668d8]/40">
              <IconMarca size={22} />
            </span>
            <span className="leading-tight">
              <span className="block text-xl font-bold tracking-tight">Radi</span>
              <span className="block text-xs text-white/75 max-sm:hidden">Cuentas médicas</span>
            </span>
          </p>

          <nav aria-label="Módulos" className="order-last basis-full pt-2 lg:order-none lg:basis-auto lg:pt-0">
            <ul className="flex gap-1 lg:flex-col">
              {RUTAS.map(({ ruta: destino, titulo, Icono }) => (
                <li key={destino}>
                  <Enlace href={destino} className={opcionMenu} aria-current={destino === ruta ? 'page' : undefined}>
                    <Icono size={19} />
                    {titulo}
                  </Enlace>
                </li>
              ))}
            </ul>
          </nav>

          <div ref={setAcciones} className="ml-auto lg:mt-1 lg:ml-0" />
          <div className="lg:mt-auto">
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
