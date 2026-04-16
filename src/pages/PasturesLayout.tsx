import React from 'react';
import { Outlet } from 'react-router-dom';
import PasturesSubNav from '../components/pastures/PasturesSubNav';

/**
 * Layout do módulo Pastos: sub-navegação entre mapa, retiros, cadastro e importação.
 */
const PasturesLayout: React.FC = () => {
  return (
    <div className="pastures-module">
      <PasturesSubNav />
      <Outlet />
    </div>
  );
};

export default PasturesLayout;
