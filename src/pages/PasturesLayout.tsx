import React from 'react';
import { Outlet } from 'react-router-dom';
import PasturesSubNav from '../components/pastures/PasturesSubNav';

const PasturesLayout: React.FC = () => {
  return (
    <div className="pastures-module -mx-4 md:-mx-6">
      <PasturesSubNav />
      <div className="px-4 md:px-6">
        <Outlet />
      </div>
    </div>
  );
};

export default PasturesLayout;
