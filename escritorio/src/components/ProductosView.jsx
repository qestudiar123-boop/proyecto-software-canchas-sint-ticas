import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Trash2, Edit3, PackagePlus, Search } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const CATEGORIAS_FALLBACK = ['Bebidas', 'Snacks', 'Alquiler', 'Otros'];

export default function ProductosView() {
  const { usuario } = useAuth();
  const rol = String(usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const esAdmin = rol === 'administrador';
  const puedeVer = esAdmin || rol === 'recepcionista';

  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState(CATEGORIAS_FALLBACK);
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [editandoId, setEditandoId] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    nombre: '',
    precio: '',
    stock: '0',
    categoria: 'Bebidas',
  });

  async function cargarDatos() {
    if (!puedeVer) return;
    setError('');
    try {
      const [resProd, resCat] = await Promise.allSettled([
        api.get('/productos'),
        api.get('/productos/categorias'),
      ]);

      if (resProd.status === 'fulfilled') {
        const d = resProd.value.data;
        setProductos(Array.isArray(d) ? d : d.productos || d.data || []);
      }
      if (resCat.status === 'fulfilled') {
        const c = resCat.value.data;
        const listaCat = Array.isArray(c) ? c : c.categorias || c.data || [];
        if (listaCat.length > 0) {
          setCategorias(listaCat.map((item) => (typeof item === 'string' ? item : item.nombre || item)));
        }
      }
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudieron cargar los productos.');
    }
  }

  useEffect(() => {
    cargarDatos();
  }, [puedeVer]);

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const cumpleCat = filtroCategoria === 'todas' || String(p.categoria) === filtroCategoria;
      const texto = `${p.nombre || ''} ${p.categoria || ''} ${p.id || ''}`.toLowerCase();
      const cumpleBusq = !busqueda.trim() || texto.includes(busqueda.trim().toLowerCase());
      return cumpleCat && cumpleBusq;
    });
  }, [productos, filtroCategoria, busqueda]);

  if (!puedeVer) {
    return (
      <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <h2 style={{ marginTop: 0 }}>Inventario</h2>
        <p style={{ color: '#64748b', margin: 0 }}>
          Este módulo está disponible para <strong>recepcionista</strong> y <strong>administrador</strong>.
        </p>
      </div>
    );
  }

  function empezarEdicion(prod) {
    setEditandoId(prod.id);
    setForm({
      nombre: prod.nombre || '',
      precio: String(prod.precio ?? ''),
      stock: String(prod.stock ?? '0'),
      categoria: prod.categoria || 'Otros',
    });
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setForm({ nombre: '', precio: '', stock: '0', categoria: categorias[0] || 'Otros' });
  }

  async function handleGuardar(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    const payload = {
      nombre: form.nombre.trim(),
      precio: Number(form.precio),
      stock: Number(form.stock),
      categoria: form.categoria,
    };

    try {
      if (editandoId) {
        await api.put(`/productos/${editandoId}`, payload);
        setMensaje(`Producto #${editandoId} actualizado.`);
      } else {
        await api.post('/productos', payload);
        setMensaje('Producto registrado en inventario.');
      }
      cancelarEdicion();
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudo guardar el producto.');
    }
  }

  async function handleAjustarStock(prod) {
    const entrada = window.prompt(
      `Ajuste de stock para "${prod.nombre}" (stock actual: ${prod.stock}). Escribe un número positivo para sumar o negativo para restar (ej. 5 o -2):`
    );
    if (entrada === null || entrada.trim() === '') return;
    const ajuste = Number(entrada);
    if (Number.isNaN(ajuste)) {
      setError('Ingresa un número válido para el ajuste de stock.');
      return;
    }

    setMensaje('');
    setError('');
    try {
      await api.patch(`/productos/${prod.id}/stock`, { ajuste, cantidad: ajuste });
      setMensaje(`Stock actualizado para "${prod.nombre}".`);
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudo ajustar el stock.');
    }
  }

  async function handleEliminar(id) {
    if (!window.confirm(`¿Eliminar el producto #${id}?`)) return;
    setMensaje('');
    setError('');
    try {
      await api.delete(`/productos/${id}`);
      setMensaje(`Producto #${id} eliminado.`);
      await cargarDatos();
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudo eliminar el producto.');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0 }}>Inventario</h2>
          <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Existencias, categorías, precios y control de stock del establecimiento.
          </p>
        </div>
        <button
          onClick={cargarDatos}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
        >
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>

      {mensaje && <div style={{ background: '#dcfce7', color: '#166534', padding: '0.65rem 0.9rem', borderRadius: '8px' }}>{mensaje}</div>}
      {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.65rem 0.9rem', borderRadius: '8px' }}>{error}</div>}

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', background: '#fff', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flex: 1, minWidth: '200px', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.45rem 0.65rem' }}>
          <Search size={15} color="#64748b" />
          <input
            type="text"
            placeholder="Buscar producto..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent' }}
          />
        </div>
        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          style={{ padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff' }}
        >
          <option value="todas">Todas las categorías</option>
          {categorias.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {esAdmin && (
        <form onSubmit={handleGuardar} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.75rem', background: '#fff', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <input type="text" required placeholder="Nombre producto" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <input type="number" required min="0" step="100" placeholder="Precio ($)" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <input type="number" required min="0" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
          <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff' }}>
            {categorias.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button type="submit" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '6px', padding: '0.55rem 0.75rem', fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={16} /> {editandoId ? 'Guardar' : 'Registrar'}
            </button>
            {editandoId && (
              <button type="button" onClick={cancelarEdicion} style={{ padding: '0.55rem 0.7rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
              <th style={{ padding: '0.7rem' }}>ID</th>
              <th style={{ padding: '0.7rem' }}>Producto</th>
              <th style={{ padding: '0.7rem' }}>Categoría</th>
              <th style={{ padding: '0.7rem' }}>Precio</th>
              <th style={{ padding: '0.7rem' }}>Stock</th>
              <th style={{ padding: '0.7rem' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {productosFiltrados.length === 0 ? (
              <tr><td colSpan="6" style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>No hay productos que coincidan.</td></tr>
            ) : (
              productosFiltrados.map((p) => (
                <tr key={p.id} style={{ borderTop: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0.7rem' }}>#{p.id}</td>
                  <td style={{ padding: '0.7rem', fontWeight: 600 }}>{p.nombre}</td>
                  <td style={{ padding: '0.7rem' }}>{p.categoria}</td>
                  <td style={{ padding: '0.7rem' }}>${p.precio}</td>
                  <td style={{ padding: '0.7rem', fontWeight: Number(p.stock) <= 3 ? 700 : 400, color: Number(p.stock) <= 3 ? '#dc2626' : 'inherit' }}>
                    {p.stock}
                  </td>
                  <td style={{ padding: '0.7rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button onClick={() => handleAjustarStock(p)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                      <PackagePlus size={14} /> Stock
                    </button>
                    {esAdmin && (
                      <>
                        <button onClick={() => empezarEdicion(p)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                          <Edit3 size={14} /> Editar
                        </button>
                        <button onClick={() => handleEliminar(p.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px', padding: '0.35rem 0.6rem', cursor: 'pointer' }}>
                          <Trash2 size={14} /> Eliminar
                        </button>
                      </>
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