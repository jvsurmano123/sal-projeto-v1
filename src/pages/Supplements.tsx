import React from 'react';
import { useLocation } from 'react-router-dom';
import { SupplementsPage } from '@/features/supplements';
import { FabricacaoPage } from '@/features/supplements/components/FabricacaoPage';
import { EstoquePage } from '@/features/supplements/components/EstoquePage';
import type { Profile } from '@/types';

interface SupplementsProps {
  profile: Profile | null;
}

const Supplements: React.FC<SupplementsProps> = ({ profile }) => {
  const location = useLocation();

  if (location.pathname === '/suplementos/fabricacao') {
    return <FabricacaoPage profile={profile} />;
  }

  if (location.pathname === '/suplementos/estoque') {
    return <EstoquePage profile={profile} />;
  }

  return <SupplementsPage profile={profile} />;
};

export default Supplements;
