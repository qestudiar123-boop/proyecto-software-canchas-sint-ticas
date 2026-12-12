import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Aviso from '../components/Aviso.jsx';

export default function CrearCuenta() {
  const { crearCuenta } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const desde = ubicacion.state?.desde || { pathname: '/' };

  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', contrasena: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [acepta, setAcepta] = useState(false);

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const enviar = async (evento) => {
    evento.preventDefault();
    if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(datos.contrasena)) {
      setError('La contraseña debe tener mínimo 8 caracteres, una mayúscula y un número.');
      return;
    }
    if (!acepta) {
      setError('Debes aceptar la política de tratamiento de datos personales para crear tu cuenta.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await crearCuenta({ ...datos, telefono: datos.telefono || undefined, acepta_politicas: true });
      navegar({ pathname: desde.pathname, search: desde.search }, { replace: true });
    } catch (e) {
      setError(e.estado === 409 ? 'Ya existe una cuenta con ese correo. Prueba entrando con ella.' : e.message);
      setEnviando(false);
    }
  };

  return (
    <div className="auth">
    <section className="formulario-pagina">
      <h1>Crear cuenta</h1>
      <p className="subtitulo">Solo necesitas tus datos básicos para reservar.</p>
      <form onSubmit={enviar} className="formulario">
        <div className="campo">
          <label htmlFor="nombre">Nombre completo</label>
          <input id="nombre" autoComplete="name" required value={datos.nombre} onChange={cambiar('nombre')} />
        </div>
        <div className="campo">
          <label htmlFor="correo">Correo</label>
          <input id="correo" type="email" autoComplete="email" required value={datos.correo} onChange={cambiar('correo')} />
        </div>
        <div className="campo">
          <label htmlFor="telefono">Teléfono (opcional)</label>
          <input id="telefono" type="tel" autoComplete="tel" value={datos.telefono} onChange={cambiar('telefono')} />
        </div>
        <div className="campo">
          <label htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={datos.contrasena}
            onChange={cambiar('contrasena')}
            aria-describedby="ayuda-contrasena"
          />
          <p id="ayuda-contrasena" className="ayuda">
            Mínimo 8 caracteres, con una mayúscula y un número.
          </p>
        </div>
        <div className="campo">
          <label htmlFor="politicas">
            <input id="politicas" type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />{' '}
            Acepto la{' '}
            <Link to="/politica-de-datos" target="_blank">
              política de tratamiento de datos personales
            </Link>{' '}
            (Ley 1581 de 2012).
          </label>
        </div>
        <Aviso tipo="error">{error}</Aviso>
        <button type="submit" className="boton boton--primario boton--ancho" disabled={enviando}>
          {enviando ? 'Creando tu cuenta' : 'Crear cuenta'}
        </button>
      </form>
      <p>
        ¿Ya tienes cuenta?{' '}
        <Link to="/entrar" state={ubicacion.state}>
          Entra aquí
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
