import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { NOMBRE_NEGOCIO } from '../config.js';

function Marca() {
  // Un balón dibujado con líneas
  return (
    <svg className="marca__icono" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
      <circle cx="16" cy="16" r="13" />
      <path d="M16 10.5 21 14.2 19.1 20H12.9L11 14.2 16 10.5Z" fill="currentColor" />
      <path d="M16 10.5V3.2M21 14.2l7-2.2M19.1 20l4.3 6M12.9 20l-4.3 6M11 14.2 4 12" />
    </svg>
  );
}

export default function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const navegar = useNavigate();

  const salir = () => {
    cerrarSesion();
    navegar('/');
  };

  return (
    <>
      <a className="saltar" href="#contenido">
        Ir al contenido
      </a>
      <header className="cabecera">
        <div className="cabecera__interior">
          <Link to="/" className="marca">
            <Marca />
            <span>{NOMBRE_NEGOCIO}</span>
          </Link>
          <nav aria-label="Principal" className="menu">
            <NavLink to="/" end>
              Canchas
            </NavLink>
            <NavLink to="/tienda">Tienda</NavLink>
            {usuario && <NavLink to="/mis-reservas">Mis reservas</NavLink>}
            {usuario ? (
              <span className="menu__sesion">
                <span className="menu__nombre">Hola, {usuario.nombre.split(' ')[0]}</span>
                <button type="button" className="enlace-boton" onClick={salir}>
                  Salir
                </button>
              </span>
            ) : (
              <>
                <NavLink to="/entrar">Entrar</NavLink>
                <Link className="boton boton--primario boton--chico" to="/crear-cuenta">
                  Crear cuenta
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="contenido" className="contenido">
        <Outlet />
      </main>
      <footer className="pie">
        <div className="pie__interior">
          <div>
            <h2>{NOMBRE_NEGOCIO}</h2>
            <p>Reserva tu cancha en línea, paga con tarjeta, PSE o Nequi y pide lo que necesites para tu partido.</p>
          </div>
          <div>
            <h2>Cómo funciona</h2>
            <ul>
              <li>Elige una hora libre.</li>
              <li>Paga el abono y queda confirmada.</li>
              <li>Muestra tu código QR al llegar.</li>
            </ul>
          </div>
          <div>
            <h2>Enlaces</h2>
            <ul>
              <li>
                <Link to="/">Canchas y horarios</Link>
              </li>
              <li>
                <Link to="/tienda">Tienda</Link>
              </li>
              <li>
                <Link to="/mis-reservas">Mis reservas</Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}
