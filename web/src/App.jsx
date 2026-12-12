import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RutaPrivada from './components/RutaPrivada.jsx';
import CanchaDetalle from './pages/CanchaDetalle.jsx';
import CrearCuenta from './pages/CrearCuenta.jsx';
import Entrar from './pages/Entrar.jsx';
import Inicio from './pages/Inicio.jsx';
import MisReservas from './pages/MisReservas.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';
import PagoResultado from './pages/PagoResultado.jsx';
import PoliticaDatos from './pages/PoliticaDatos.jsx';
import Tienda from './pages/Tienda.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="canchas/:id" element={<CanchaDetalle />} />
        <Route path="tienda" element={<Tienda />} />
        <Route path="entrar" element={<Entrar />} />
        <Route path="crear-cuenta" element={<CrearCuenta />} />
        <Route path="politica-de-datos" element={<PoliticaDatos />} />
        <Route
          path="mis-reservas"
          element={
            <RutaPrivada>
              <MisReservas />
            </RutaPrivada>
          }
        />
        <Route
          path="pago/resultado/:reservaId"
          element={
            <RutaPrivada>
              <PagoResultado />
            </RutaPrivada>
          }
        />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
