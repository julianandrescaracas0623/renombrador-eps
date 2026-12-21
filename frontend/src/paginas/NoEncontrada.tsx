import Enlace from '../components/Enlace'
import { boton } from '../estilos'

export default function NoEncontrada() {
  return (
    <section className="mx-auto w-full max-w-[100rem] px-4 py-16 lg:px-8" aria-labelledby="titulo-no-encontrada">
      <h1 id="titulo-no-encontrada" tabIndex={-1} className="text-3xl font-bold focus:outline-none">
        Esta página no existe
      </h1>
      <p className="mt-2 mb-6 text-gris">Revisa la dirección o vuelve al renombrador.</p>
      <Enlace href="/" className={boton.primario}>
        Ir al renombrador
      </Enlace>
    </section>
  )
}
