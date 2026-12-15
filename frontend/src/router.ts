import { useSyncExternalStore } from 'react'

/*
 * Enrutador mínimo con la History API (sin dependencias). Flask devuelve
 * index.html para cualquier ruta desconocida, así que basta con leer
 * location.pathname y avisar a React cuando cambia.
 */

const EVENTO = 'navegacion'

function normalizar(ruta: string): string {
  const limpia = ruta.replace(/\/+$/, '')
  return limpia === '' ? '/' : limpia
}

function suscribir(alCambiar: () => void): () => void {
  window.addEventListener('popstate', alCambiar)
  window.addEventListener(EVENTO, alCambiar)
  return () => {
    window.removeEventListener('popstate', alCambiar)
    window.removeEventListener(EVENTO, alCambiar)
  }
}

function rutaActual(): string {
  return normalizar(window.location.pathname)
}

export function useRuta(): string {
  return useSyncExternalStore(suscribir, rutaActual)
}

export function navegar(ruta: string): void {
  if (normalizar(ruta) === rutaActual()) return
  window.history.pushState(null, '', ruta)
  window.dispatchEvent(new Event(EVENTO))
  window.scrollTo({ top: 0 })
}
