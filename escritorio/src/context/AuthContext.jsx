import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);
const ROLES_PERMITIDOS = ['administrador', 'recepcionista'];

function registrarEvidenciaAcceso({ correo, rol, permitido, motivo }) {
  const evento = {
    fechaHora: new Date().toISOString(),
    aplicacion: 'escritorio',
    correo: correo || 'desconocido',
    rol: rol || 'sin_rol',
    permitido,
    motivo: motivo || (permitido ? 'Acceso concedido' : 'Acceso bloqueado'),
  };

  try {
    const historial = JSON.parse(localStorage.getItem('evidencia_accesos_escritorio') || '[]');
    historial.unshift(evento);
    localStorage.setItem('evidencia_accesos_escritorio', JSON.stringify(historial.slice(0, 50)));
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const saved = localStorage.getItem('usuario');
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      const rolActual = String(parsed?.rol || parsed?.rol_nombre || '').toLowerCase();
      return ROLES_PERMITIDOS.includes(rolActual) ? parsed : null;
    } catch {
      return null;
    }
  });
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const handleLogout = () => setUsuario(null);
    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  async function login(credenciales) {
    setCargando(true);
    try {
      const { data } = await api.post('/auth/login', credenciales);
      const token = data.token || data.data?.token;
      let user = data.usuario || data.user || data.data?.usuario || null;

      if (!token) throw new Error('El servidor no devolvió un token.');
      localStorage.setItem('token', token);

      if (!user) {
        const perfilRes = await api.get('/auth/perfil');
        user = perfilRes.data.usuario || perfilRes.data.user || perfilRes.data;
      }

      const rolNormalizado = String(user?.rol || user?.rol_nombre || '').toLowerCase();
      if (!ROLES_PERMITIDOS.includes(rolNormalizado)) {
        localStorage.removeItem('token');
        localStorage.removeItem('usuario');
        registrarEvidenciaAcceso({
          correo: user?.correo || credenciales.correo,
          rol: rolNormalizado,
          permitido: false,
          motivo: `Rol "${rolNormalizado || 'desconocido'}" no permitido en escritorio`,
        });
        return {
          ok: false,
          mensaje: 'Solo recepcionista y administrador pueden ingresar a escritorio.',
        };
      }

      const usuarioListo = { ...user, rol: rolNormalizado };
      localStorage.setItem('usuario', JSON.stringify(usuarioListo));
      setUsuario(usuarioListo);

      registrarEvidenciaAcceso({
        correo: usuarioListo.correo || credenciales.correo,
        rol: rolNormalizado,
        permitido: true,
        motivo: 'Inicio de sesión autorizado en escritorio',
      });

      return { ok: true };
    } catch (err) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      const mensaje =
        err.response?.data?.mensaje ||
        err.response?.data?.error ||
        err.message ||
        'No se pudo iniciar sesión.';

      registrarEvidenciaAcceso({
        correo: credenciales.correo,
        rol: 'no_autenticado',
        permitido: false,
        motivo: mensaje,
      });

      return { ok: false, mensaje };
    } finally {
      setCargando(false);
    }
  }

  function logout() {
    if (usuario) {
      registrarEvidenciaAcceso({
        correo: usuario.correo,
        rol: usuario.rol,
        permitido: true,
        motivo: 'Cierre de sesión en escritorio',
      });
    }
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}