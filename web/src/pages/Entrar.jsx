import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Aviso from '../components/Aviso.jsx';

export default function Entrar() {
  const { iniciarSesion } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const desde = ubicacion.state?.desde || { pathname: '/' };

  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await iniciarSesion(correo, contrasena);
      navegar({ pathname: desde.pathname, search: desde.search }, { replace: true });
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  };

  return (
    <div className="auth">
    <section className="formulario-pagina">
      <h1>Entrar</h1>
      <p className="subtitulo">Con tu cuenta puedes reservar, pagar y ver tus códigos QR.</p>
      <form onSubmit={enviar} className="formulario">
        <div className="campo">
          <label htmlFor="correo">Correo</label>
          <input id="correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            type="password"
            autoComplete="current-password"
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </div>
        <Aviso tipo="error">{error}</Aviso>
        <button type="submit" className="boton boton--primario boton--ancho" disabled={enviando}>
          {enviando ? 'Entrando' : 'Entrar'}
        </button>
      </form>
      <p>
        ¿Todavía no tienes cuenta?{' '}
        <Link to="/crear-cuenta" state={ubicacion.state}>
          Crea una gratis
        </Link>
      </p>
    </section>
      <aside className="auth__panel" aria-label="Qué puedes hacer con tu cuenta">
        <h2>Con tu cuenta</h2>
        <ul>
          <li>
            <span className="auth__marca" aria-hidden="true">✓</span>
            <div>
              <strong>Reservas en segundos</strong>
              <span>Elige la hora, mira el precio y listo.</span>
            </div>
          </li>
          <li>
            <span className="auth__marca" aria-hidden="true">✓</span>
            <div>
              <strong>Pagas en línea</strong>
              <span>Tarjeta, PSE o Nequi, con abono o completo.</span>
            </div>
          </li>
          <li>
            <span className="auth__marca" aria-hidden="true">✓</span>
            <div>
              <strong>Entras con tu QR</strong>
              <span>Se lo muestras al encargado al llegar.</span>
            </div>
          </li>
          <li>
            <span className="auth__marca" aria-hidden="true">✓</span>
            <div>
              <strong>Pides a la cancha</strong>
              <span>Lo que necesites durante tu partido.</span>
            </div>
          </li>
        </ul>
      </aside>
    </div>
  );
}
