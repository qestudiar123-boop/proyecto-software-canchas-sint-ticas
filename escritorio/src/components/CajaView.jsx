import { useEffect, useState } from 'react';
import { Lock, Receipt, RefreshCw, Unlock, Wallet } from 'lucide-react';
import api from '../services/api';

export default function CajaView() {
  const [cajas, setCajas] = useState([]);
  const [montoInicial, setMontoInicial] = useState('0');
  const [montoFinal, setMontoFinal] = useState('');
  const [resumenEntrega, setResumenEntrega] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function cargarCajas() {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/cajas');
      const lista = Array.isArray(data) ? data : data.cajas || data.turnos || data.data || [];
      setCajas(lista);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo cargar la información de caja.'
      );
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarCajas();
  }, []);

  async function handleAbrirCaja(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    try {
      await api.post('/cajas/abrir', {
        monto_inicial: Number(montoInicial) || 0,
      });
      setMensaje('Caja abierta correctamente.');
      setMontoInicial('0');
      await cargarCajas();
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo abrir la caja.'
      );
    }
  }

  async function handleCerrarCaja(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    try {
      const payload = {};
      if (montoFinal !== '') {
        payload.monto_contado = Number(montoFinal);
      }
      const { data } = await api.post('/cajas/cerrar', payload);
      setMensaje('Caja cerrada correctamente.');
      setMontoFinal('');
      const cajaCerrada = data.caja || data.turno || data.data || data;
      if (cajaCerrada && typeof cajaCerrada === 'object') {
        setResumenEntrega({
          id: cajaCerrada.id ?? '',
          datos: cajaCerrada.resumen || cajaCerrada,
        });
      }
      await cargarCajas();
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo cerrar la caja.'
      );
    }
  }

  async function handleVerResumen(id) {
    setError('');
    try {
      const { data } = await api.get(`/cajas/${id}/resumen`);
      const detalle = data.resumen || data.caja || data.data || data;
      setResumenEntrega({ id, datos: detalle });
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
          err.response?.data?.error ||
          'No se pudo consultar el resumen de entrega.'
      );
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1200px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Wallet size={22} /> Caja
          </h2>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Apertura y cierre de caja, historial de turnos y resumen de entrega.
          </p>
        </div>
        <button onClick={cargarCajas} className="btn-secondary">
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
        <form onSubmit={handleAbrirCaja} className="card" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem', color: '#166534' }}>
            <Unlock size={18} /> Abrir caja
          </h3>
          <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            Monto inicial ($)
            <input
              type="number"
              min="0"
              className="input-control"
              value={montoInicial}
              onChange={(e) => setMontoInicial(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary">
            Abrir caja
          </button>
        </form>

        <form onSubmit={handleCerrarCaja} className="card" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem', color: '#991b1b' }}>
            <Lock size={18} /> Cerrar caja
          </h3>
          <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            Monto final entregado (opcional)
            <input
              type="number"
              min="0"
              placeholder="Automático si queda vacío"
              className="input-control"
              value={montoFinal}
              onChange={(e) => setMontoFinal(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="btn-primary"
            style={{ background: '#dc2626' }}
          >
            Cerrar caja
          </button>
        </form>
      </div>

      {resumenEntrega && (
        <div className="card" style={{ padding: '1.1rem' }}>
          <h3 style={{ margin: '0 0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem' }}>
            <Receipt size={18} color="#0f172a" /> Resumen de entrega — Caja #{resumenEntrega.id}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            {Object.entries(resumenEntrega.datos || {}).map(([clave, valor]) => {
              let texto = String(valor ?? '-');
              if (typeof valor === 'object' && valor !== null) {
                texto = JSON.stringify(valor);
              } else if (
                clave.includes('monto') ||
                clave.includes('pagos') ||
                clave.includes('ventas') ||
                clave.includes('ingresos') ||
                clave.includes('efectivo') ||
                clave.includes('diferencia')
              ) {
                const num = Number(valor);
                if (!Number.isNaN(num)) texto = `$${num.toLocaleString()}`;
              } else if (clave.includes('fecha') && valor) {
                const d = new Date(valor);
                if (!Number.isNaN(d.getTime())) texto = d.toLocaleString();
              }

              return (
                <div key={clave} style={{ background: '#f8fafc', border: '1px solid var(--border-soft)', borderRadius: '10px', padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                    {clave.replaceAll('_', ' ')}
                  </div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 700, marginTop: '0.25rem', wordBreak: 'break-word' }}>
                    {texto}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Apertura</th>
              <th>Cierre</th>
              <th>Inicial</th>
              <th>Final</th>
              <th>Resumen</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center' }}>Cargando turnos...</td>
              </tr>
            ) : cajas.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No hay turnos de caja registrados.
                </td>
              </tr>
            ) : (
              cajas.map((c) => {
                const fechaAp = c.fecha_apertura || c.apertura;
                const fechaCi = c.fecha_cierre || c.cierre;
                const inicial = c.monto_inicial ?? c.inicial ?? 0;
                const finalMonto = c.monto_contado ?? c.monto_final ?? c.final;
                return (
                  <tr key={c.id}>
                    <td>#{c.id}</td>
                    <td>{fechaAp ? new Date(fechaAp).toLocaleString() : '-'}</td>
                    <td>{fechaCi ? new Date(fechaCi).toLocaleString() : 'Abierta'}</td>
                    <td>${Number(inicial).toLocaleString()}</td>
                    <td>{finalMonto != null ? `$${Number(finalMonto).toLocaleString()}` : '-'}</td>
                    <td>
                      <button onClick={() => handleVerResumen(c.id)} className="btn-secondary">
                        Ver resumen
                      </button>
                    </td>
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