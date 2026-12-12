import { NOMBRE_NEGOCIO } from '../config.js';

// BORRADOR: revisa este texto y complétalo con los datos reales del negocio (razón social, NIT,
// dirección y correo de contacto) antes de publicar el sistema.
export default function PoliticaDatos() {
  return (
    <div className="contenido--ancho">
      <section className="formulario-pagina">
        <h1>Política de tratamiento de datos personales</h1>
        <p>
          {NOMBRE_NEGOCIO} es el responsable del tratamiento de los datos personales que recoge en este sitio, de
          acuerdo con la Ley 1581 de 2012 y el Decreto 1377 de 2013.
        </p>
        <h2>Qué datos recogemos y para qué</h2>
        <p>
          Recogemos tu nombre, correo, teléfono (opcional) y contraseña (guardada cifrada) para crear tu cuenta, gestionar
          tus reservas, pagos y pedidos, y contactarte sobre ellos. Los pagos en línea los procesa Wompi; nosotros no
          guardamos los datos de tu tarjeta.
        </p>
        <h2>Tus derechos</h2>
        <p>
          Puedes conocer, actualizar, rectificar y solicitar la supresión de tus datos, y revocar esta autorización,
          escribiendo al correo de contacto del negocio.
        </p>
        <h2>Registro de tu aceptación</h2>
        <p>Al crear tu cuenta guardamos la fecha, la hora y la dirección IP desde la que aceptaste esta política.</p>
      </section>
    </div>
  );
}
