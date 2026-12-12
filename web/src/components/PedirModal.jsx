import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { pesos } from '../lib/dinero.js';
import { agruparPorCategoria } from '../lib/productos.js';
import Aviso from './Aviso.jsx';
import Cargando from './Cargando.jsx';
import IconoProducto from './IconoProducto.jsx';
import Modal from './Modal.jsx';

const MAX_POR_PRODUCTO = 10;

export default function PedirModal({ reserva, onCerrar, onActualizado }) {
  const [productos, setProductos] = useState(null);
  const [cantidades, setCantidades] = useState({});
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState(null);

  useEffect(() => {
    api
      .get('/productos/catalogo')
      .then(setProductos)
      .catch((e) => setError(e.message));
  }, []);

  const grupos = useMemo(() => (productos ? agruparPorCategoria(productos) : []), [productos]);
  const lineas = productos ? productos.filter((p) => cantidades[p.id] > 0) : [];
  const total = lineas.reduce((suma, p) => suma + p.precio * cantidades[p.id], 0);
  const unidades = lineas.reduce((suma, p) => suma + cantidades[p.id], 0);

  const cambiar = (producto, delta) =>
    setCantidades((actual) => {
      const tope = Math.min(MAX_POR_PRODUCTO, producto.quedan ?? MAX_POR_PRODUCTO);
      const nueva = Math.max(0, Math.min(tope, (actual[producto.id] || 0) + delta));
      return { ...actual, [producto.id]: nueva };
    });

  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const respuesta = await api.post('/pedidos', {
        reserva_id: reserva.id,
        items: lineas.map((p) => ({ producto_id: p.id, cantidad: cantidades[p.id] })),
        nota: nota.trim() || undefined,
      });
      setHecho(respuesta);
      await onActualizado();
    } catch (e) {
      setError(e.message);
      // Si se agotó algo mientras pedías, refresca el catálogo para mostrar lo que queda
      if (e.estado === 409) api.get('/productos/catalogo').then(setProductos).catch(() => {});
    } finally {
      setEnviando(false);
    }
  };

  if (hecho) {
    return (
      <Modal titulo="Pedido enviado" onCerrar={onCerrar}>
        <Aviso tipo="exito">{hecho.mensaje}</Aviso>
        <p>
          Total del pedido: <strong>{pesos(hecho.pedido.total)}</strong>. Lo pagas en la cancha cuando te lo entreguen.
        </p>
        <div className="acciones">
          <button type="button" className="boton boton--primario" onClick={onCerrar}>
            Listo
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo="Pide para tu partido" onCerrar={onCerrar}>
      <p className="modal__detalle">
        {reserva.cancha}, de {reserva.hora_inicio} a {reserva.hora_fin}
      </p>
      <p className="nota">Te lo llevan a la cancha y lo pagas allá, en efectivo o con el medio que reciba el complejo.</p>

      {!productos && !error && <Cargando texto="Cargando la tienda" />}
      <Aviso tipo="error">{error}</Aviso>

      {productos && productos.length === 0 && <p className="vacio">La tienda todavía no tiene productos.</p>}

      {productos && productos.length > 0 && (
        <form onSubmit={enviar}>
          <div className="catalogo-modal">
            {grupos.map(({ categoria, items }) => (
              <section key={categoria} aria-label={categoria}>
                <h3>{categoria}</h3>
                {items.map((p) => (
                  <div className={`producto${p.disponible ? '' : ' producto--agotado'}`} key={p.id}>
                    <IconoProducto categoria={p.categoria} />
                    <div>
                      <p>{p.nombre}</p>
                      <p className="precio">{pesos(p.precio)}</p>
                    </div>
                    {p.disponible ? (
                      <div className="cantidad">
                        <button type="button" aria-label={`Quitar una unidad de ${p.nombre}`} onClick={() => cambiar(p, -1)} disabled={!cantidades[p.id]}>
                          −
                        </button>
                        <output aria-label={`Cantidad de ${p.nombre}`}>{cantidades[p.id] || 0}</output>
                        <button
                          type="button"
                          aria-label={`Agregar una unidad de ${p.nombre}`}
                          onClick={() => cambiar(p, 1)}
                          disabled={(cantidades[p.id] || 0) >= Math.min(MAX_POR_PRODUCTO, p.quedan ?? MAX_POR_PRODUCTO)}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <span className="estado estado--cancelada">Agotado</span>
                    )}
                    {p.quedan !== null && p.disponible && <p className="producto__estado producto__estado--pocas">Quedan {p.quedan}</p>}
                  </div>
                ))}
              </section>
            ))}
          </div>

          <div className="campo">
            <label htmlFor="nota">Nota para quien te lo lleva (opcional)</label>
            <input id="nota" maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Por ejemplo: las aguas bien frías" />
          </div>

          <p className="total-pedido">
            <span>Total ({unidades} {unidades === 1 ? 'producto' : 'productos'})</span>
            <output aria-label="Total del pedido">{pesos(total)}</output>
          </p>
          <div className="acciones">
            <button type="submit" className="boton boton--primario" disabled={enviando || unidades === 0}>
              {enviando ? 'Enviando' : 'Hacer el pedido'}
            </button>
            <button type="button" className="boton boton--secundario" onClick={onCerrar}>
              Cerrar
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
