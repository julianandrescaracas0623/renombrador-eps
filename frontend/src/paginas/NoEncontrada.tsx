import Enlace from '../components/Enlace'

export default function NoEncontrada() {
  return (
    <section className="pagina" aria-labelledby="titulo-no-encontrada">
      <div className="tarjeta estado-pagina">
        <p className="estado-codigo" aria-hidden="true">404</p>
        <h1 id="titulo-no-encontrada" tabIndex={-1} className="estado-titulo">
          Esta página no existe
        </h1>
        <p className="estado-texto">Revisa la dirección o vuelve a una de las herramientas.</p>
        <Enlace href="/" className="boton boton-primario">
          Ir al renombrador
        </Enlace>
      </div>
    </section>
  )
}
