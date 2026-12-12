import { useEffect, useState } from 'react';
import { RefreshCw, UserPlus, KeyRound, Power } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ClientesView() {
  const { usuario } = useAuth();
  const rolActual = String(usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const esAdmin = rolActual === 'administrador';

  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    contrasena: '',
    rol: 'cliente',
  });

  async function cargarUsuarios() {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/usuarios');
      const lista = Array.isArray(data) ? data : data.usuarios || data.data || [];
      setUsuarios(lista);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudieron cargar los usuarios.'
      );
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarUsuarios();
  }, []);

  async function handleRegistrar(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    try {
      await api.post('/usuarios', {
        nombre: form.nombre.trim(),
        correo: form.correo.trim(),
        telefono: form.telefono.trim() || undefined,
        contrasena: form.contrasena,
        rol: form.rol,
      });
      setMensaje('Usuario registrado correctamente.');
      setForm({
        nombre: '',
        correo: '',
        telefono: '',
        contrasena: '',
        rol: 'cliente',
      });
      await cargarUsuarios();
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo registrar el usuario.'
      );
    }
  }

  async function handleToggleEstado(u) {
    setMensaje('');
    setError('');
    try {
      const activoActual = u.estado !== false && String(u.estado).toLowerCase() !== 'inactivo';
      await api.patch(`/usuarios/${u.id}/estado`, { estado: !activoActual });
      setMensaje(`Estado actualizado para ${u.nombre || u.correo}.`);
      await cargarUsuarios();
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo cambiar el estado.'
      );
    }
  }

  async function handleResetClave(u) {
    const nuevaClave = window.prompt(`Nueva contraseña para ${u.nombre || u.correo}:`);
    if (!nuevaClave) return;
    setMensaje('');
    setError('');
    try {
      await api.patch(`/usuarios/${u.id}/contrasena`, { contrasena: nuevaClave });
      setMensaje(`Contraseña actualizada para ${u.nombre || u.correo}.`);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo actualizar la contraseña.'
      );
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1200px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Clientes / Usuarios</h2>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Consulta y registro de usuarios del sistema y clientes registrados.
          </p>
        </div>
        <button onClick={cargarUsuarios} className="btn-secondary">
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

      {esAdmin && (
        <form
          onSubmit={handleRegistrar}
          className="card"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', padding: '1rem' }}
        >
          <input
            type="text"
            required
            placeholder="Nombre completo"
            className="input-control"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          />
          <input
            type="email"
            required
            placeholder="Correo"
            className="input-control"
            value={form.correo}
            onChange={(e) => setForm({ ...form, correo: e.target.value })}
          />
          <input
            type="text"
            placeholder="Teléfono"
            className="input-control"
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
          />
          <input
            type="password"
            required
            placeholder="Contraseña"
            className="input-control"
            value={form.contrasena}
            onChange={(e) => setForm({ ...form, contrasena: e.target.value })}
          />
          <select
            className="input-control"
            value={form.rol}
            onChange={(e) => setForm({ ...form, rol: e.target.value })}
          >
            <option value="cliente">cliente</option>
            <option value="recepcionista">recepcionista</option>
            <option value="encargado">encargado</option>
            <option value="administrador">administrador</option>
          </select>
          <button type="submit" className="btn-primary">
            <UserPlus size={16} /> Registrar
          </button>
        </form>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              {esAdmin && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={esAdmin ? 6 : 5} style={{ textAlign: 'center' }}>Cargando...</td>
              </tr>
            ) : usuarios.length === 0 ? (
              <tr>
                <td colSpan={esAdmin ? 6 : 5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No hay usuarios registrados.
                </td>
              </tr>
            ) : (
              usuarios.map((u) => {
                const activo = u.estado !== false && String(u.estado).toLowerCase() !== 'inactivo';
                const rolUsuario = u.rol || u.rol_nombre || 'cliente';
                return (
                  <tr key={u.id}>
                    <td>#{u.id}</td>
                    <td style={{ fontWeight: 600 }}>{u.nombre || '-'}</td>
                    <td>{u.correo}</td>
                    <td>{rolUsuario}</td>
                    <td>
                      <span className={`badge ${activo ? 'badge-ok' : 'badge-off'}`}>
                        {activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {esAdmin && (
                      <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button onClick={() => handleToggleEstado(u)} className="btn-secondary">
                          <Power size={14} /> {activo ? 'Desactivar' : 'Activar'}
                        </button>
                        <button onClick={() => handleResetClave(u)} className="btn-secondary">
                          <KeyRound size={14} /> Clave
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