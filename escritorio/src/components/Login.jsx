import { useState } from 'react';
import { ShieldCheck, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, cargando } = useAuth();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const res = await login({ correo: correo.trim(), contrasena });
    if (!res.ok) {
      setError(res.mensaje);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '1.5rem',
        background: 'linear-gradient(135deg, #0b1324 0%, #1e293b 100%)',
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ width: '100%', maxWidth: '400px', padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <ShieldCheck size={28} color="#16a34a" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.3rem' }}>Canchas Sintéticas</h1>
            <p style={{ margin: '0.15rem 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Acceso exclusivo · Recepción y Administración
            </p>
          </div>
        </div>

        {error && (
          <div style={{ background: 'var(--danger-soft)', color: 'var(--danger-text)', padding: '0.7rem 0.9rem', borderRadius: '8px', fontSize: '0.88rem' }}>
            {error}
          </div>
        )}

        <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          Correo electrónico
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.5rem 0.65rem' }}>
            <Mail size={16} color="#64748b" />
            <input
              type="email"
              required
              placeholder="admin@canchas.local"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              style={{ border: 'none', outline: 'none', width: '100%', background: 'transparent' }}
            />
          </div>
        </label>

        <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          Contraseña
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.5rem 0.65rem' }}>
            <Lock size={16} color="#64748b" />
            <input
              type="password"
              required
              placeholder="••••••••"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              style={{ border: 'none', outline: 'none', width: '100%', background: 'transparent' }}
            />
          </div>
        </label>

        <button type="submit" className="btn-primary" disabled={cargando} style={{ marginTop: '0.35rem', padding: '0.7rem' }}>
          {cargando ? 'Validando...' : 'Iniciar sesión'}
        </button>
      </form>
    </div>
  );
}