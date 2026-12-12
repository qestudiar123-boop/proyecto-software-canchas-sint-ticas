import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Login';
import Layout from './components/Layout';
import ReservasView from './components/ReservasView';
import CanchasView from './components/CanchasView';
import UsuariosView from './components/UsuariosView';
import CajaView from './components/CajaView';
import PedidosView from './components/PedidosView';
import ProductosView from './components/ProductosView';
import ReportesView from './components/ReportesView';

function PanelEscritorio() {
  const { usuario } = useAuth();
  const [vista, setVista] = useState('reservas');

  if (!usuario) {
    return <Login />;
  }

  return (
    <Layout vistaActual={vista} setVistaActual={setVista}>
      {vista === 'reservas' && <ReservasView />}
      {vista === 'canchas' && <CanchasView />}
      {vista === 'clientes' && <UsuariosView />}
      {vista === 'caja' && <CajaView />}
      {vista === 'pedidos' && <PedidosView />}
      {vista === 'inventario' && <ProductosView />}
      {vista === 'reportes' && <ReportesView />}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PanelEscritorio />
    </AuthProvider>
  );
}