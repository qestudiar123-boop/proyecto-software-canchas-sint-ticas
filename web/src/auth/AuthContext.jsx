import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setToken, alVencerSesion } from '../api.js';

const CLAVE = 'canchas.token';
const Contexto = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cerrarSesion = useCallback(() => {
    localStorage.removeItem(CLAVE);
    setToken(null);
    setUsuario(null);
  }, []);

  // Al abrir la página, recupera la sesión guardada (si el token sigue siendo válido)
  useEffect(() => {
    alVencerSesion(cerrarSesion);
    const guardado = localStorage.getItem(CLAVE);
    if (!guardado) {
      setToken(null);
      setCargando(false);
      return;
    }
    setToken(guardado);
    api
      .get('/auth/perfil')
      .then(setUsuario)
      .catch(cerrarSesion)
      .finally(() => setCargando(false));
  }, [cerrarSesion]);

  const iniciarSesion = useCallback(async (correo, contrasena) => {
    const respuesta = await api.post('/auth/login', { correo, contrasena });
    localStorage.setItem(CLAVE, respuesta.token);
    setToken(respuesta.token);
    setUsuario(respuesta.usuario);
    return respuesta.usuario;
  }, []);

  const crearCuenta = useCallback(
    async (datos) => {
      await api.post('/auth/registro', datos);
      return iniciarSesion(datos.correo, datos.contrasena);
    },
    [iniciarSesion]
  );

  const valor = useMemo(
    () => ({ usuario, cargando, iniciarSesion, crearCuenta, cerrarSesion }),
    [usuario, cargando, iniciarSesion, crearCuenta, cerrarSesion]
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAuth() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return valor;
}
