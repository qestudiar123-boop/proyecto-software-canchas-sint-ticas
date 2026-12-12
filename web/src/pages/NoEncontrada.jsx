import { Link } from 'react-router-dom';

export default function NoEncontrada() {
  return (
    <div className="contenido--ancho">
    <section className="formulario-pagina">
      <h1>No encontramos esa página</h1>
      <p>La dirección no existe o cambió de lugar.</p>
      <p>
        <Link className="boton boton--primario" to="/">
          Ver las canchas
        </Link>
      </p>
    </section>
    </div>
  );
}
