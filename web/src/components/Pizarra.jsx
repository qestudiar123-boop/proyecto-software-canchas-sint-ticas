import { Link } from 'react-router-dom';
import { pesos } from '../lib/dinero.js';

const ETIQUETAS = { libre: 'libre', ocupada: 'ocupada', pasada: 'ya pasó' };

/**
 * La pizarra del día: una fila por cancha y una columna por hora.
 * filas:        [{ id, nombre, franjas }]  (franjas viene de generarFranjas)
 * enlaceDe:     (fila, franja) => ruta      para convertir las horas libres en enlaces
 * alElegir:     (fila, franja, indice) => void   para convertirlas en botones
 * seleccion:    { filaId, desde, hasta }    horas elegidas ('HH:MM'), para resaltarlas
 */
export default function Pizarra({ filas, enlaceDe, alElegir, seleccion, etiqueta = 'Disponibilidad por hora' }) {
  const columnas = [...new Set(filas.flatMap((f) => f.franjas.map((x) => x.inicio)))].sort();
  if (columnas.length === 0) {
    return <p className="pizarra__vacia">No hay horarios publicados para este día.</p>;
  }

  return (
    <div className="pizarra" tabIndex={0} role="region" aria-label={etiqueta}>
      <table>
        <thead>
          <tr>
            <th scope="col" className="pizarra__esquina">
              <span className="visualmente-oculto">Cancha</span>
            </th>
            {columnas.map((hora) => (
              <th scope="col" key={hora} className="pizarra__hora">
                {hora.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id}>
              <th scope="row" className="pizarra__cancha">
                {fila.nombre}
              </th>
              {columnas.map((hora) => {
                const indice = fila.franjas.findIndex((x) => x.inicio === hora);
                const franja = fila.franjas[indice];
                if (!franja) {
                  return (
                    <td key={hora}>
                      <span className="celda celda--cerrada" title="Sin tarifa a esta hora" />
                    </td>
                  );
                }
                const elegida =
                  seleccion && seleccion.filaId === fila.id && hora >= seleccion.desde && hora < seleccion.hasta;
                const nombre = `${fila.nombre}, ${franja.inicio} a ${franja.fin}, ${ETIQUETAS[franja.estado]}${
                  franja.estado === 'libre' ? `, ${pesos(franja.valor)} la hora` : ''
                }`;

                if (franja.estado !== 'libre') {
                  return (
                    <td key={hora}>
                      <span className={`celda celda--${franja.estado}`} role="img" aria-label={nombre} />
                    </td>
                  );
                }
                const clase = `celda celda--libre${elegida ? ' celda--elegida' : ''}`;
                return (
                  <td key={hora}>
                    {enlaceDe ? (
                      <Link className={clase} to={enlaceDe(fila, franja)} aria-label={nombre} title={pesos(franja.valor)} />
                    ) : (
                      <button
                        type="button"
                        className={clase}
                        aria-label={nombre}
                        aria-pressed={Boolean(elegida)}
                        title={pesos(franja.valor)}
                        onClick={() => alElegir(fila, franja, indice)}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LeyendaPizarra() {
  return (
    <ul className="leyenda" aria-label="Significado de los colores">
      <li>
        <span className="celda celda--libre celda--muestra" aria-hidden="true" /> Libre
      </li>
      <li>
        <span className="celda celda--ocupada celda--muestra" aria-hidden="true" /> Ocupada
      </li>
      <li>
        <span className="celda celda--pasada celda--muestra" aria-hidden="true" /> Ya pasó
      </li>
      <li>
        <span className="celda celda--elegida celda--muestra" aria-hidden="true" /> Tu elección
      </li>
    </ul>
  );
}
