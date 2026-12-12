import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Cargando from './Cargando.jsx';

export default function RutaPrivada({ children }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();
  if (cargando) return <Cargando texto="Revisando tu sesión" />;
  if (!usuario) return <Navigate to="/entrar" replace state={{ desde: ubicacion }} />;
  return children;
}
