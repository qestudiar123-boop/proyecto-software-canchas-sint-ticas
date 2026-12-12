import { useEffect, useMemo, useState } from 'react';
import { Check, X, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function PedidosView() {
  const { usuario } = useAuth();
  const rol = (usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const puedeGestionar = rol === 'administrador' || rol === 'recepcionista';

  const [pedidos, setPedidos] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function cargarPedidos() {
    setError('');
    try {
      const endpoint = puedeGestionar ? '/pedidos' : '/pedidos/mios';
      const { data } = await api.get(endpoint);
      const lista = Array.isArray(data) ? data : data.pedidos || data.data || [];
      setPedidos(lista);
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudieron cargar los pedidos.');
    }
  }

  useEffect(() => {
    cargarPedidos();
  }, [puedeGestionar]);

  async function cambiarEstadoPedido(id, accion) {
    setMensaje('');
    setError('');
    try {
      await api.patch(`/pedidos/${id}/${accion}`);
      setMensaje(`Pedido #${id} marcado como ${accion === 'entregar' ? 'entregado' : 'cancelado'}.`);
      await cargarPedidos();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || `No se pudo ${accion} el pedido.`);
    }
  }

  const pedidosFiltrados = useMemo(() => {
    if (filtroEstado === 'todos') return pedidos;
    return pedidos.filter((p) => String(p.estado).toLowerCase() === filtroEstado);
  }, [pedidos, filtroEstado]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0 }}>Registro de Pedidos</h2>
          <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Seguimiento de pedidos asociados a reservas y su estado de entrega.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            style={{ padding: '0.45rem 0.7rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}
          >
            <option value="todos">Todos</option>
            <option value="pendiente">Pendiente</option>
            <option value="entregado">Entregado</option>
            <option value="cancelado">Cancelado</option>
          </select>
          <button
            onClick={cargarPedidos}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
          >
            <RefreshCw size={15} /> Actualizar
          </button>
        </div>
      </div>

      {mensaje && <div style={{ background: '#dcfce7', color: '#166534', padding: '0.65rem 0.9rem', borderRadius: '8px' }}>{mensaje}</div>}
      {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.65rem 0.9rem', borderRadius: '8px' }}>{error}</div>}

      <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
              <th style={{ padding: '0.7rem' }}>ID</th>
              <th style={{ padding: '0.7rem' }}>Reserva</th>
              <th style={{ padding: '0.7rem' }}>Total</th>
              <th style={{ padding: '0.7rem' }}>Estado</th>
              <th style={{ padding: '0.7rem' }}>Nota</th>
              <th style={{ padding: '0.7rem' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pedidosFiltrados.length === 0 ? (
              <tr><td colSpan="6" style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>No hay pedidos para mostrar.</td></tr>
            ) : (
              pedidosFiltrados.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0.7rem' }}>#{p.id}</td>
                  <td style={{ padding: '0.7rem' }}>#{p.reserva_id}</td>
                  <td style={{ padding: '0.7rem' }}>${p.total}</td>
                  <td style={{ padding: '0.7rem', fontWeight: 600 }}>{p.estado}</td>
                  <td style={{ padding: '0.7rem' }}>{p.nota || '-'}</td>
                  <td style={{ padding: '0.7rem', display: 'flex', gap: '0.4rem' }}>
                    {puedeGestionar && p.estado === 'pendiente' && (
                      <button onClick={() => cambiarEstadoPedido(p.id, 'entregar')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#dcfce7', color: '#166534', border: 'none', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}>
                        <Check size={14} /> Entregar
                      </button>
                    )}
                    {p.estado === 'pendiente' && (
                      <button onClick={() => cambiarEstadoPedido(p.id, 'cancelar')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}>
                        <X size={14} /> Cancelar
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}