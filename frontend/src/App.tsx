import { useEffect, useRef, useState } from 'react'
import './App.css'
import BotonTema from './components/BotonTema'
import type { Tema } from './components/BotonTema'
import Enlace from './components/Enlace'
import CalculadoraCopagos from './copagos/CalculadoraCopagos'
import { IconCalculadora, IconMarca, IconRenombrar } from './icons'
import NoEncontrada from './paginas/NoEncontrada'
import Renombrador from './paginas/Renombrador'
import { navegar, useRuta } from './router'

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

function obtenerBarraColapsada(): boolean {
  try {
    return localStorage.getItem('barra-colapsada') === '1'
  } catch {
    return false
  }
}

const RUTAS = [
  {
    ruta: '/',
    titulo: 'Renombrador',
    descripcion: 'Soportes para radicar',
    documento: 'Renombrador de soportes · Renombrador EPS',
    Icono: IconRenombrar,
  },
  {
    ruta: '/copagos',
    titulo: 'Calculadora de copagos',
    descripcion: 'Medicina prepagada',
    documento: 'Calculadora de copagos · Renombrador EPS',
    Icono: IconCalculadora,
  },
] as const

export default function App() {
  const [tema, setTema] = useState<Tema>(obtenerTemaInicial)
  const [colapsada, setColapsada] = useState(obtenerBarraColapsada)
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
      localStorage.setItem('barra-colapsada', colapsada ? '1' : '0')
    } catch {
      // localStorage no disponible: la preferencia solo dura la sesión
    }
  }, [colapsada])

  // Al cambiar de ruta: título de la pestaña y foco en el encabezado de la página
  useEffect(() => {
    document.title = actual?.documento ?? 'Página no encontrada · Renombrador EPS'

    if (primeraCarga.current) {
      primeraCarga.current = false
      return
    }
    contenidoRef.current?.querySelector<HTMLElement>('.pagina:not([hidden]) h1')?.focus()
  }, [actual])

  function alTocarMarca() {
    if (window.matchMedia?.('(max-width: 900px)').matches) {
      navegar('/')
      return
    }
    setColapsada((c) => !c)
  }

  return (
    <div className={`app ${colapsada ? 'barra-colapsada' : ''}`}>
      <a className="saltar-contenido" href="#contenido">
        Saltar al contenido
      </a>

      <header className="barra" id="barra-lateral">
        {/* Tocar la marca contrae o expande el menú; en móvil (barra superior) lleva al inicio */}
        <button
          type="button"
          className="marca"
          onClick={alTocarMarca}
          aria-expanded={!colapsada}
          aria-controls="barra-lateral"
          aria-label={colapsada ? 'Renombrador EPS: expandir menú lateral' : 'Renombrador EPS: contraer menú lateral'}
          data-tooltip="Expandir menú"
          title={colapsada ? 'Expandir menú' : 'Contraer menú'}
        >
          <IconMarca size={34} />
          <span className="marca-texto">
            <span className="marca-nombre">Renombrador EPS</span>
            <span className="marca-lema">Facturación IPS</span>
          </span>
        </button>

        <nav className="navegacion" aria-label="Módulos">
          <p className="navegacion-titulo" aria-hidden="true">
            Herramientas
          </p>
          <ul>
            {RUTAS.map(({ ruta: destino, titulo, descripcion, Icono }) => {
              const activa = destino === ruta
              return (
                <li key={destino}>
                  <Enlace
                    href={destino}
                    className={`navegacion-enlace ${activa ? 'activa' : ''}`}
                    aria-current={activa ? 'page' : undefined}
                    data-tooltip={titulo}
                  >
                    <span className="navegacion-icono">
                      <Icono size={18} />
                    </span>
                    <span className="navegacion-texto">
                      <span className="navegacion-nombre">{titulo}</span>
                      <span className="navegacion-descripcion">{descripcion}</span>
                    </span>
                  </Enlace>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="barra-pie">
          <BotonTema
            tema={tema}
            onAlternar={() => setTema((t) => (t === 'light' ? 'dark' : 'light'))}
            compacto={colapsada}
          />
        </div>
      </header>

      <main className="contenido" id="contenido" ref={contenidoRef} tabIndex={-1}>
        {/* Las dos páginas quedan montadas para no perder el lote ni un proceso en curso al navegar */}
        <Renombrador activa={ruta === '/'} />
        <CalculadoraCopagos activa={ruta === '/copagos'} />
        {!actual && <NoEncontrada />}
      </main>
    </div>
  )
}
