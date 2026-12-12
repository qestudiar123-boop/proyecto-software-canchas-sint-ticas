import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw, Search } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ReservasView() {
  const { usuario } = useAuth();
  const rol = String(usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const puedeGestionar = rol === 'administrador' || rol === 'recepcionista';

  const [reservas, setReservas] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [fecha, setFecha] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function cargarReservas() {
    setCargando(true);
    setError('');
    try {
      // Recepción y administración ven la agenda general; los demás roles, solo sus reservas
      const { data } = await api.get(puedeGestionar ? '/reservas' : '/reservas/mias', {
        params: fecha ? { fecha } : {},
      });
      const lista = Array.isArray(data) ? data : data.reservas || data.data || [];
      setReservas(lista);
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudieron cargar las reservas.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarReservas();
  }, [fecha]);

  async function cambiarEstado(id, accion) {
    setMensaje('');
    setError('');
    try {
      await api.patch(`/reservas/${id}/${accion}`);
      setMensaje(`Reserva #${id} actualizada (${accion}).`);
      await cargarReservas();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || `No se pudo ${accion} la reserva.`);
    }
  }

  function obtenerCanchaTexto(r) {
    if (r.cancha_nombre) return r.cancha_nombre;
    if (r.cancha?.nombre) return r.cancha.nombre;
    const id = r.cancha_id ?? r.canchaId ?? r.cancha?.id;
    return id != null ? `Cancha #${id}` : 'Sin cancha';
  }

  function obtenerClienteTexto(r) {
    if (r.usuario_nombre || r.cliente_nombre) return r.usuario_nombre || r.cliente_nombre;
    if (r.usuario?.nombre || r.cliente?.nombre) return r.usuario?.nombre || r.cliente?.nombre;
    const id = r.usuario_id ?? r.cliente_id ?? r.usuarioId ?? r.usuario?.id;
    return id != null ? `Cliente #${id}` : 'Cliente registrado';
  }

  const reservasFiltradas = useMemo(() => {
    return reservas.filter((r) => {
      const cumpleEstado = filtroEstado === 'todas' || String(r.estado).toLowerCase() === filtroEstado;
      const texto = `${r.id || ''} ${obtenerCanchaTexto(r)} ${obtenerClienteTexto(r)} ${r.fecha || ''}`.toLowerCase();
      const cumpleBusqueda = !busqueda.trim() || texto.includes(busqueda.trim().toLowerCase());
      return cumpleEstado && cumpleBusqueda;
    });
  }, [reservas, filtroEstado, busqueda]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1200px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Registro de Canchas Agendadas y Reservas</h2>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Consulta de reservas registradas, clientes, horarios y estado de atención.
          </p>
        </div>
        <button onClick={cargarReservas} className="btn-secondary">
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>

      {mensaje && (
        <div style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)', padding: '0.7rem 1rem', borderRadius: '10px', fontWeight: 500 }}>
          {mensaje}
        </div>
      )}
      {error && (
        <div style={{ background: 'var(--danger-soft)', color: 'var(--danger-text)', padding: '0.7rem 1rem', borderRadius: '10px', fontWeight: 500 }}>
          {error}
        </div>
      )}

      <div className="card" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', padding: '0.85rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, minWidth: '220px', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.45rem 0.65rem', background: '#fff' }}>
          <Search size={15} color="#64748b" />
          <input
            type="text"
            placeholder="Buscar por cancha, cliente, ID o fecha..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent' }}
          />
        </div>
        <input
          type="date"
          className="input-control"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          title="Filtrar por fecha"
        />
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="input-control"
        >
          <option value="todas">Todos los estados</option>
          <option value="pendiente">Pendiente</option>
          <option value="confirmada">Confirmada</option>
          <option value="finalizada">Finalizada</option>
          <option value="cancelada">Cancelada</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Cancha</th>
              <th>Cliente</th>
              <th>Fecha</th>
              <th>Horario</th>
              <th>Total</th>
              <th>Estado</th>
              {puedeGestionar && <th>Control</th>}
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={puedeGestionar ? 8 : 7} style={{ textAlign: 'center' }}>Cargando...</td>
              </tr>
            ) : reservasFiltradas.length === 0 ? (
              <tr>
                <td colSpan={puedeGestionar ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No hay reservas registradas con esos filtros.
                </td>
              </tr>
            ) : (
              reservasFiltradas.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td style={{ fontWeight: 600 }}>{obtenerCanchaTexto(r)}</td>
                  <td>{obtenerClienteTexto(r)}</td>
                  <td>{String(r.fecha).slice(0, 10)}</td>
                  <td>{r.hora_inicio} - {r.hora_fin}</td>
                  <td>{r.valor_total != null ? `$${Number(r.valor_total).toLocaleString()}` : '-'}</td>
                  <td>
                    <span className={`badge ${r.estado === 'cancelada' ? 'badge-off' : 'badge-ok'}`}>
                      {r.estado}
                    </span>
                  </td>
                  {puedeGestionar && (
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      {r.estado !== 'confirmada' && r.estado !== 'cancelada' && r.estado !== 'finalizada' && (
                        <button
                          onClick={() => cambiarEstado(r.id, 'confirmar')}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#dcfce7', color: '#166534', border: 'none', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}
                        >
                          <CheckCircle2 size={14} /> Confirmar
                        </button>
                      )}
                      {r.estado !== 'cancelada' && r.estado !== 'finalizada' && (
                        <button
                          onClick={() => cambiarEstado(r.id, 'cancelar')}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}
                        >
                          <XCircle size={14} /> Cancelar
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}