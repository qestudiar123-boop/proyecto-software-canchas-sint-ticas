import { useEffect, useState } from 'react';
import { BarChart3, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function GraficaBarras({ titulo, items, color = '#16a34a', esMoneda = false, sufijo = '' }) {
  const maxVal = Math.max(1, ...items.map((i) => Number(i.valor) || 0));

  return (
    <div className="card" style={{ padding: '1rem' }}>
      <h3 style={{ margin: '0 0 0.85rem', fontSize: '1rem' }}>{titulo}</h3>
      {items.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Sin datos para graficar en este rango.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {items.map((item, idx) => {
            const val = Number(item.valor) || 0;
            const pct = Math.min(100, Math.max(0, Math.round((val / maxVal) * 100)));
            const textoValor = esMoneda
              ? `$${val.toLocaleString()}`
              : `${val.toLocaleString()}${sufijo}`;
            return (
              <div key={`${item.label}-${idx}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                  <span>{item.label}</span>
                  <strong>{textoValor}</strong>
                </div>
                <div style={{ height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: color,
                      borderRadius: '999px',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ReportesView() {
  const { usuario } = useAuth();
  const rol = String(usuario?.rol || usuario?.rol_nombre || '').toLowerCase();
  const esAdmin = rol === 'administrador';

  const [pestana, setPestana] = useState('resumen');
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [datos, setDatos] = useState(null);
  const [evidencias, setEvidencias] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  function leerEvidencias() {
    try {
      const lista = JSON.parse(localStorage.getItem('evidencia_accesos_escritorio') || '[]');
      setEvidencias(Array.isArray(lista) ? lista : []);
    } catch {
      setEvidencias([]);
    }
  }

  async function cargarReporte(tipo = pestana, fechaConsulta = fecha) {
    leerEvidencias();
    if (tipo === 'evidencias' || !esAdmin) return;

    setCargando(true);
    setError('');
    try {
      const { data } = await api.get(`/reportes/${tipo}`, {
        params: { fecha: fechaConsulta },
      });
      setDatos(data);
    } catch (err) {
      setError(err.response?.data?.mensaje || err.response?.data?.error || 'No se pudo cargar el reporte.');
      setDatos(null);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarReporte(pestana, fecha);
  }, [esAdmin, pestana]);

  const tabs = [
    ...(esAdmin
      ? [
          { id: 'resumen', label: 'Resumen del día' },
          { id: 'ocupacion', label: 'Ocupación' },
          { id: 'ingresos', label: 'Ingresos' },
          { id: 'clientes-frecuentes', label: 'Clientes frecuentes' },
        ]
      : []),
    { id: 'evidencias', label: 'Evidencia de accesos' },
  ];

  const reservasHoy = datos?.reservas_hoy || {};
  const ingresosHoy = datos?.ingresos_hoy || {};
  const canchasOcupacion = Array.isArray(datos?.canchas) ? datos.canchas : [];
  const totalesIngresos = datos?.totales || {};
  const porDia = Array.isArray(datos?.por_dia) ? datos.por_dia : [];
  const clientesFrecuentes = Array.isArray(datos?.clientes) ? datos.clientes : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1200px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <BarChart3 size={22} /> Reportes y Control
          </h2>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Indicadores visuales de operación, ocupación, ingresos, clientes y acceso a escritorio.
          </p>
        </div>

        {pestana !== 'evidencias' && esAdmin && (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="date"
              className="input-control"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
            <button onClick={() => cargarReporte(pestana, fecha)} className="btn-secondary">
              <RefreshCw size={15} /> Consultar
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {tabs.map((t) => {
          const activa = pestana === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setPestana(t.id)}
              style={{
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: activa ? '#0f172a' : '#fff',
                color: activa ? '#fff' : '#0f172a',
                fontWeight: activa ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div style={{ background: 'var(--danger-soft)', color: 'var(--danger-text)', padding: '0.7rem 1rem', borderRadius: '10px', fontWeight: 500 }}>
          {error}
        </div>
      )}

      {pestana === 'evidencias' ? (
        <div className="card" style={{ padding: '1rem' }}>
          <h3 style={{ margin: '0 0 0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem' }}>
            <ShieldCheck size={18} /> Registro de accesos a escritorio (recepción y administración)
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {evidencias.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      Aún no hay registros de acceso.
                    </td>
                  </tr>
                ) : (
                  evidencias.map((ev, idx) => (
                    <tr key={`${ev.fechaHora}-${idx}`}>
                      <td>{new Date(ev.fechaHora).toLocaleString()}</td>
                      <td>{ev.correo}</td>
                      <td>{ev.rol}</td>
                      <td>
                        <span className={`badge ${ev.permitido ? 'badge-ok' : 'badge-off'}`}>
                          {ev.permitido ? 'Permitido' : 'Bloqueado'}
                        </span>
                      </td>
                      <td>{ev.motivo}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : !esAdmin ? (
        <div className="card" style={{ padding: '1.25rem' }}>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Los reportes gerenciales son exclusivos para el rol <strong>administrador</strong>.
          </p>
        </div>
      ) : cargando ? (
        <div className="card" style={{ padding: '1.25rem' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Cargando reporte...</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {pestana === 'resumen' && datos && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.85rem' }}>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Reservas hoy</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.2rem' }}>{reservasHoy.total ?? 0}</div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Asistencias hoy</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.2rem' }}>{datos.asistencias_hoy ?? 0}</div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Ingresos totales hoy</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.2rem', color: '#166534' }}>
                    ${Number(ingresosHoy.total ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cajas abiertas</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.2rem' }}>{datos.cajas_abiertas ?? 0}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                <GraficaBarras
                  titulo="Reservas por estado"
                  color="#0284c7"
                  items={[
                    { label: 'Pendiente', valor: reservasHoy.pendiente ?? 0 },
                    { label: 'Confirmada', valor: reservasHoy.confirmada ?? 0 },
                    { label: 'Finalizada', valor: reservasHoy.finalizada ?? 0 },
                    { label: 'Cancelada', valor: reservasHoy.cancelada ?? 0 },
                  ]}
                />
                <GraficaBarras
                  titulo="Desglose de ingresos ($)"
                  color="#16a34a"
                  esMoneda
                  items={[
                    { label: 'Pagos de reservas', valor: ingresosHoy.pagos_reservas ?? 0 },
                    { label: 'Ventas de productos', valor: ingresosHoy.ventas_productos ?? 0 },
                  ]}
                />
              </div>

              {Array.isArray(datos.stock_bajo) && datos.stock_bajo.length > 0 && (
                <div className="card" style={{ padding: '1rem' }}>
                  <h3 style={{ margin: '0 0 0.65rem', fontSize: '1rem' }}>Productos con stock bajo</h3>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    {datos.stock_bajo.map((prod) => (
                      <span key={prod.id} className="badge badge-off">
                        {prod.nombre}: {prod.stock} uds
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {pestana === 'ocupacion' && datos && (
            <>
              <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span><strong>Período:</strong> {datos.desde} al {datos.hasta}</span>
                <span><strong>Días evaluados:</strong> {datos.dias ?? '-'}</span>
              </div>

              <GraficaBarras
                titulo="Porcentaje de ocupación por cancha (%)"
                color="#0284c7"
                sufijo="%"
                items={canchasOcupacion.map((c) => ({
                  label: `${c.nombre} (${c.horas_reservadas ?? 0}h / ${c.horas_disponibles ?? 0}h)`,
                  valor: c.ocupacion_pct ?? 0,
                }))}
              />

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Cancha</th>
                      <th>Reservas</th>
                      <th>Horas reservadas</th>
                      <th>Horas disponibles</th>
                      <th>Ocupación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {canchasOcupacion.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          No hay datos de ocupación para mostrar.
                        </td>
                      </tr>
                    ) : (
                      canchasOcupacion.map((c, i) => (
                        <tr key={c.cancha_id ?? i}>
                          <td style={{ fontWeight: 600 }}>{c.nombre}</td>
                          <td>{c.reservas ?? 0}</td>
                          <td>{c.horas_reservadas ?? 0}</td>
                          <td>{c.horas_disponibles ?? 0}</td>
                          <td><strong>{c.ocupacion_pct ?? 0}%</strong></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {pestana === 'ingresos' && datos && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.85rem' }}>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pagos de reservas</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, marginTop: '0.2rem' }}>
                    ${Number(totalesIngresos.pagos_reservas ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Ventas de productos</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, marginTop: '0.2rem' }}>
                    ${Number(totalesIngresos.ventas_productos ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cantidad de ventas</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, marginTop: '0.2rem' }}>
                    {totalesIngresos.cantidad_ventas ?? 0}
                  </div>
                </div>
                <div className="card" style={{ padding: '0.95rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total ingresos</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, marginTop: '0.2rem', color: '#166534' }}>
                    ${Number(totalesIngresos.total ?? 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <GraficaBarras
                titulo="Ingresos diarios en el período ($)"
                color="#16a34a"
                esMoneda
                items={porDia.map((d) => ({
                  label: d.fecha,
                  valor: d.total ?? 0,
                }))}
              />
            </>
          )}

          {pestana === 'clientes-frecuentes' && datos && (
            <div className="card" style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Clientes frecuentes</h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Período: {datos.desde} al {datos.hasta}
                </span>
              </div>
              {clientesFrecuentes.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  No hay clientes frecuentes registrados en este rango de fechas.
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Correo</th>
                        <th>Reservas</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clientesFrecuentes.map((cl, i) => (
                        <tr key={cl.id ?? cl.usuario_id ?? i}>
                          <td style={{ fontWeight: 600 }}>{cl.nombre || `Cliente #${cl.id ?? i}`}</td>
                          <td>{cl.correo || '-'}</td>
                          <td>{cl.reservas ?? cl.total_reservas ?? '-'}</td>
                          <td>{cl.total != null ? `$${Number(cl.total).toLocaleString()}` : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}