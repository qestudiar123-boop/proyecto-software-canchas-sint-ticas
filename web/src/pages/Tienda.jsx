import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Aviso from '../components/Aviso.jsx';
import Cargando from '../components/Cargando.jsx';
import IconoProducto from '../components/IconoProducto.jsx';
import { pesos } from '../lib/dinero.js';
import { agruparPorCategoria } from '../lib/productos.js';

export default function Tienda() {
  const { usuario } = useAuth();
  const [productos, setProductos] = useState(null);
  const [error, setError] = useState('');
  const [categoria, setCategoria] = useState('');

  useEffect(() => {
    api
      .get('/productos/catalogo')
      .then(setProductos)
      .catch((e) => setError(e.message));
  }, []);

  const grupos = useMemo(() => (productos ? agruparPorCategoria(productos) : []), [productos]);
  const visibles = grupos.filter((g) => !categoria || g.categoria === categoria);

  return (
    <>
      <section className="banda">
        <div className="banda__interior">
          <h1>La tienda</h1>
          <p>Pide lo que necesites para tu partido. Se pide desde Mis reservas el día de tu reserva y se paga en la cancha.</p>
        </div>
      </section>

      <div className="sobre-banda">
        <div className="caja">
          <div className="acciones" style={{ marginBottom: 'var(--e4)' }}>
            <Link className="boton boton--primario" to={usuario ? '/mis-reservas' : '/entrar'}>
              {usuario ? 'Ir a mis reservas y pedir' : 'Entrar para pedir'}
            </Link>
          </div>

          <Aviso tipo="error">{error}</Aviso>
          {!productos && !error && <Cargando texto="Cargando la tienda" />}
          {productos && productos.length === 0 && <p className="vacio">La tienda todavía no tiene productos.</p>}

          {grupos.length > 1 && (
            <div className="chips" role="group" aria-label="Categorías" style={{ marginBottom: 'var(--e5)' }}>
              <button type="button" className="chip" aria-pressed={!categoria} onClick={() => setCategoria('')}>
                Todo
              </button>
              {grupos.map((g) => (
                <button key={g.categoria} type="button" className="chip" aria-pressed={categoria === g.categoria} onClick={() => setCategoria(g.categoria)}>
                  {g.categoria}
                </button>
              ))}
            </div>
          )}

          {visibles.map(({ categoria: nombre, items }) => (
            <section key={nombre} aria-labelledby={`cat-${nombre}`} style={{ marginBottom: 'var(--e6)' }}>
              <h2 id={`cat-${nombre}`}>{nombre}</h2>
              <ul className="productos">
                {items.map((p) => (
                  <li key={p.id} className={`producto${p.disponible ? '' : ' producto--agotado'}`}>
                    <IconoProducto categoria={p.categoria} />
                    <div>
                      <h3>{p.nombre}</h3>
                      <p className="precio">{pesos(p.precio)}</p>
                    </div>
                    <p className={`producto__estado${p.quedan !== null && p.disponible ? ' producto__estado--pocas' : ''}`}>
                      {!p.disponible ? 'Agotado por ahora' : p.quedan !== null ? `Quedan solo ${p.quedan}` : 'Disponible'}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
