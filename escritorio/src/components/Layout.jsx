import {
  CalendarCheck,
  Goal,
  Users,
  Wallet,
  ShoppingBag,
  Boxes,
  BarChart3,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MENU = [
  { id: 'reservas', label: 'Agenda / Reservas', icon: CalendarCheck },
  { id: 'canchas', label: 'Canchas', icon: Goal },
  { id: 'clientes', label: 'Clientes / Usuarios', icon: Users },
  { id: 'caja', label: 'Caja', icon: Wallet },
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
  { id: 'inventario', label: 'Inventario', icon: Boxes },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
];

export default function Layout({ vistaActual, setVistaActual, children }) {
  const { usuario, logout } = useAuth();

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside
        style={{
          width: '245px',
          background: 'var(--bg-sidebar)',
          color: '#fff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '1.15rem 0.85rem',
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ padding: '0.35rem 0.6rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>Canchas Sintéticas</div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.2rem' }}>
              {usuario?.nombre || usuario?.correo} · {usuario?.rol}
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: '1rem' }}>
            {MENU.map((item) => {
              const Icono = item.icon;
              const activa = vistaActual === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setVistaActual(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    width: '100%',
                    padding: '0.65rem 0.8rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: activa ? '#16a34a' : 'transparent',
                    color: activa ? '#fff' : '#cbd5e1',
                    fontWeight: activa ? 600 : 400,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <Icono size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={logout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            width: '100%',
            padding: '0.65rem 0.8rem',
            borderRadius: '8px',
            border: '1px solid rgba(248,113,113,0.35)',
            background: 'rgba(239,68,68,0.1)',
            color: '#fca5a5',
            cursor: 'pointer',
          }}
        >
          <LogOut size={17} />
          <span>Cerrar sesión</span>
        </button>
      </aside>

      <main style={{ flex: 1, padding: '1.5rem 2rem', overflowY: 'auto' }}>{children}</main>
    </div>
  );
}