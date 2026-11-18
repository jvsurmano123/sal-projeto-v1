import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Profile } from '@/types';
import { TransferWizardPage } from '@/features/transfers';

interface TransferPageProps {
  profile: Profile | null;
}

const TransferPage: React.FC<TransferPageProps> = ({ profile }) => {
  const navigate = useNavigate();
  return (
    <div>
      <TransferWizardPage
        profile={profile}
        onComplete={() => navigate('/pastos')}
        onVerPendencias={() => navigate('/pendencias')}
      />
    </div>
  );
};

export default TransferPage;
