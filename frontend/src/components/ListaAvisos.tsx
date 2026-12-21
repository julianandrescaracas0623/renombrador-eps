import { useState } from 'react'
import type { Aviso } from '../avisos'
import { boton, resumenPlegable } from '../estilos'
import { copiarAlPortapapeles } from '../portapapeles'

export type AvisoConLista = Aviso & {
  /** Un grupo por ZIP cuando el aviso es de archivos distintos; sin nombre si es de todo el lote. */
  grupos: { archivo: string | null; lista: string[] }[]
}

interface Props {
  avisos: AvisoConLista[]
  /** Abiertos en el resultado; cerrados en la revisión previa, donde la planilla ya los muestra */
  abiertos?: boolean
}

const MAXIMO = 60

export default function ListaAvisos({ avisos, abiertos = false }: Props) {
  const [copiado, setCopiado] = useState<{ campo: string; ok: boolean } | null>(null)

  async function copiar(campo: string, lista: string[]) {
    const ok = await copiarAlPortapapeles(lista.join('\n'))
    setCopiado({ campo, ok })
    setTimeout(() => setCopiado((actual) => (actual?.campo === campo ? null : actual)), 2500)
  }

  return (
    <div className="border-t border-linea">
      <p className="sr-only" role="status">
        {copiado && (copiado.ok ? 'Lista copiada.' : 'No se pudo copiar la lista.')}
      </p>
      {avisos.map(({ campo, titulo, ayuda, grupos }) => {
        const lista = grupos.flatMap((g) => g.lista)
        return (
          <details key={campo} className="group border-b border-linea" open={abiertos}>
            <summary className={`${resumenPlegable} py-2.5`}>
              {titulo}
              <span className="rounded-xs bg-falta px-1.5 text-sobre-falta tabular-nums">{lista.length}</span>
            </summary>
            <div className="max-w-[75ch] pb-4 pl-[15px]">
              <p className="text-gris">{ayuda}</p>
              {grupos.map((grupo, i) => (
                <div key={`${i}-${grupo.archivo}`} className="mt-2.5">
                  {grupo.archivo && <p className="nombre text-sm text-gris">{grupo.archivo}</p>}
                  <ul className="nombre flex flex-wrap gap-x-4 gap-y-1 font-semibold">
                    {grupo.lista.slice(0, MAXIMO).map((x, n) => (
                      <li key={`${n}-${x}`}>{x}</li>
                    ))}
                    {grupo.lista.length > MAXIMO && (
                      <li className="font-normal text-gris">y {grupo.lista.length - MAXIMO} más</li>
                    )}
                  </ul>
                </div>
              ))}
              <button
                type="button"
                className={`${boton.texto} mt-3 text-sm`}
                onClick={() => void copiar(campo, lista)}
              >
                {copiado?.campo === campo ? (copiado.ok ? 'Lista copiada' : 'No se pudo copiar') : 'Copiar lista'}
              </button>
            </div>
          </details>
        )
      })}
    </div>
  )
}
