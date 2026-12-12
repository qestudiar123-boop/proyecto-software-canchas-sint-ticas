import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CanchasView() {
  const { usuario } = useAuth();
  const rol = String(usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const esAdmin = rol === 'administrador';

  const [canchas, setCanchas] = useState([]);
  const [soloActivas, setSoloActivas] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const [formCancha, setFormCancha] = useState({
    nombre: '',
    tipo: 'futbol5',
    descripcion: '',
    estado: true,
  });

  async function cargarCanchas() {
    setError('');
    try {
      const { data } = await api.get('/canchas');
      const lista = Array.isArray(data) ? data : data.canchas || data.data || [];
      setCanchas(lista);
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudieron cargar las canchas.');
    }
  }

  useEffect(() => {
    cargarCanchas();
  }, []);

  const canchasVisibles = useMemo(() => {
    if (!soloActivas) return canchas;
    return canchas.filter((c) => c.estado !== false);
  }, [canchas, soloActivas]);

  async function handleCrearCancha(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    try {
      await api.post('/canchas', {
        nombre: formCancha.nombre,
        tipo: formCancha.tipo,
        descripcion: formCancha.descripcion || undefined,
        estado: true,
      });
      setMensaje('Cancha agregada correctamente.');
      setFormCancha({ nombre: '', tipo: 'futbol5', descripcion: '', estado: true });
      await cargarCanchas();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'Error al agregar cancha.');
    }
  }

  async function handleToggleEstadoCancha(cancha) {
    setMensaje('');
    setError('');
    try {
      await api.put(`/canchas/${cancha.id}`, {
        nombre: cancha.nombre,
        tipo: cancha.tipo,
        descripcion: cancha.descripcion,
        estado: cancha.estado === false,
      });
      setMensaje(`Cancha "${cancha.nombre}" actualizada.`);
      await cargarCanchas();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'Error al actualizar cancha.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1200px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Canchas</h2>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Consulta las canchas registradas, filtra activas o agrega una nueva cancha.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            onClick={() => setSoloActivas((prev) => !prev)}
            className="btn-secondary"
          >
            {soloActivas ? 'Ver todas' : 'Solo activas'}
          </button>
          <button onClick={cargarCanchas} className="btn-secondary">
            <RefreshCw size={15} /> Actualizar
          </button>
        </div>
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

      {esAdmin && (
        <form
          onSubmit={handleCrearCancha}
          className="card"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', padding: '1rem' }}
        >
          <input
            type="text"
            required
            placeholder="Nombre de la cancha"
            className="input-control"
            value={formCancha.nombre}
            onChange={(e) => setFormCancha({ ...formCancha, nombre: e.target.value })}
          />
          <select
            value={formCancha.tipo}
            className="input-control"
            onChange={(e) => setFormCancha({ ...formCancha, tipo: e.target.value })}
          >
            <option value="futbol5">Fútbol 5</option>
            <option value="futbol7">Fútbol 7</option>
            <option value="futbol8">Fútbol 8</option>
          </select>
          <input
            type="text"
            placeholder="Descripción (opcional)"
            className="input-control"
            value={formCancha.descripcion}
            onChange={(e) => setFormCancha({ ...formCancha, descripcion: e.target.value })}
          />
          <button type="submit" className="btn-primary">
            <Plus size={16} /> Agregar cancha
          </button>
        </form>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Tipo</th>
              <th>Descripción</th>
              <th>Estado</th>
              {esAdmin && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {canchasVisibles.length === 0 ? (
              <tr>
                <td colSpan={esAdmin ? 6 : 5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No hay canchas para mostrar.
                </td>
              </tr>
            ) : (
              canchasVisibles.map((c) => {
                const activa = c.estado !== false;
                return (
                  <tr key={c.id}>
                    <td>#{c.id}</td>
                    <td style={{ fontWeight: 600 }}>{c.nombre}</td>
                    <td>{c.tipo}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{c.descripcion || '-'}</td>
                    <td>
                      <span className={`badge ${activa ? 'badge-ok' : 'badge-off'}`}>
                        {activa ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    {esAdmin && (
                      <td>
                        <button onClick={() => handleToggleEstadoCancha(c)} className="btn-secondary">
                          {activa ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}