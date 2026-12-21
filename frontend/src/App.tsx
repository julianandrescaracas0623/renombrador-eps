import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import BotonTema from './components/BotonTema'
import type { Tema } from './components/BotonTema'
import Enlace from './components/Enlace'
import CalculadoraCopagos from './copagos/CalculadoraCopagos'
import { opcionMenu, textoMenu } from './estilos'
import { IconBarra, IconMarca, IconPorcentaje, IconSubir } from './icons'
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

const CLAVE_BARRA = 'barra-colapsada'

function barraCerradaInicial(): boolean {
  try {
    return localStorage.getItem(CLAVE_BARRA) === '1'
  } catch {
    return false
  }
}

const RUTAS = [
  { ruta: '/', titulo: 'Radicación', Icono: IconSubir, documento: 'Radi: cuentas médicas listas para radicar' },
  { ruta: '/copagos', titulo: 'Copagos', Icono: IconPorcentaje, documento: 'Calculadora de copagos · Radi' },
] as const

export default function App() {
  const [tema, setTema] = useState<Tema>(obtenerTemaInicial)
  const [cerrada, setCerrada] = useState(barraCerradaInicial)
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

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_BARRA, cerrada ? '1' : '0')
    } catch {
      // localStorage no disponible: la preferencia solo dura la sesión
    }
  }, [cerrada])

  // Al cambiar de ruta: título de la pestaña y foco en el encabezado de la página
  useEffect(() => {
    document.title = actual?.documento ?? 'Página no encontrada · Radi'

    if (primeraCarga.current) {
      primeraCarga.current = false
      return
    }
    contenidoRef.current?.querySelector<HTMLElement>('section:not([hidden]) h1')?.focus()
  }, [actual])

  /** Un clic en la barra la cierra o la abre, salvo sobre una opción del menú. */
  function alPulsarBarra(e: MouseEvent<HTMLElement>) {
    if ((e.target as HTMLElement).closest('a, button') || !window.matchMedia('(min-width: 64rem)').matches) return
    setCerrada((c) => !c)
  }

  return (
    <div className={`flex min-h-dvh flex-col transition-[padding] duration-200 ${cerrada ? 'lg:pl-18' : 'lg:pl-60'}`}>
      <a
        className="sr-only z-50 rounded-lg bg-hoja px-4 py-2 font-semibold text-tinta focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        href="#contenido"
      >
        Saltar al contenido
      </a>

      {/* En pantallas grandes es una barra lateral; en las demás, la franja de arriba */}
      <header
        data-cerrada={cerrada || undefined}
        onClick={alPulsarBarra}
        className="group/barra fondo-lateral z-20 text-white transition-[width] duration-200 [--accion:#ffffff] lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:cursor-pointer lg:select-none lg:data-cerrada:w-18"
      >
        <div className="flex h-full flex-wrap items-center gap-x-3 px-4 pt-3 pb-2 lg:flex-col lg:flex-nowrap lg:items-stretch lg:px-4 lg:py-6 lg:group-data-cerrada/barra:px-3">
          <p className="flex items-center gap-3 lg:mb-8 lg:px-2 lg:group-data-cerrada/barra:justify-center lg:group-data-cerrada/barra:px-0">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-145 from-[#38b6ff] to-[#1668d8] shadow-lg shadow-[#1668d8]/40">
              <IconMarca size={22} />
            </span>
            <span className={`leading-tight whitespace-nowrap ${textoMenu}`}>
              <span className="block text-xl font-bold tracking-tight">Radi</span>
              <span className="block text-xs text-white/75 max-sm:hidden">Cuentas médicas</span>
            </span>
          </p>

          <nav aria-label="Módulos" className="order-last basis-full pt-2 lg:order-none lg:basis-auto lg:pt-0">
            <ul className="flex gap-1 lg:flex-col">
              {RUTAS.map(({ ruta: destino, titulo, Icono }) => (
                <li key={destino}>
                  <Enlace
                    href={destino}
                    className={opcionMenu}
                    aria-current={destino === ruta ? 'page' : undefined}
                    title={cerrada ? titulo : undefined}
                  >
                    <Icono size={19} />
                    <span className={textoMenu}>{titulo}</span>
                  </Enlace>
                </li>
              ))}
            </ul>
          </nav>

          <div ref={setAcciones} className="ml-auto lg:mt-1 lg:ml-0" />
          <div className="lg:mt-auto lg:space-y-1">
            <BotonTema tema={tema} onAlternar={() => setTema((t) => (t === 'light' ? 'dark' : 'light'))} />
            {/* La barra se pliega con un clic; este botón solo aparece al llegar con el teclado */}
            <button
              type="button"
              className={`${opcionMenu} not-focus-visible:sr-only max-lg:hidden`}
              onClick={() => setCerrada((c) => !c)}
              aria-expanded={!cerrada}
              aria-label={cerrada ? 'Abrir menú' : 'Cerrar menú'}
            >
              <IconBarra size={19} />
              <span className={textoMenu}>Cerrar menú</span>
            </button>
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
