import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Profile } from '../types';
import TransferWizard from '../components/transfers/TransferWizard';
import SyncStatusIndicator from '../components/transfers/SyncStatusIndicator';
import { ArrowLeft } from 'lucide-react';

interface TransferPageProps {
  profile: Profile | null;
}

const TransferPage: React.FC<TransferPageProps> = ({ profile }) => {
  const navigate = useNavigate();

  const handleComplete = () => {
    navigate('/pastos');
  };

  return (
    <div style={{ padding: '24px', maxWidth: '800px', margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
        }}
      >
        <button
          onClick={() => navigate('/pastos')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'none',
            border: 'none',
            color: 'var(--text-primary, #000000)',
            fontSize: '16px',
            fontWeight: 600,
            cursor: 'pointer',
            padding: '8px 0',
          }}
        >
          <ArrowLeft size={20} />
          Voltar para Pastos
        </button>
        <SyncStatusIndicator />
      </div>

      <h1
        style={{
          margin: '0 0 8px 0',
          fontSize: '28px',
          fontWeight: 700,
          color: 'var(--text-primary, #000000)',
        }}
      >
        Transferir Lotes
      </h1>
      <p
        style={{
          margin: '0 0 32px 0',
          fontSize: '14px',
          color: 'var(--text-secondary, #616161)',
        }}
      >
        Mova animais de um pasto para outro de forma rpida e segura.
      </p>

      <TransferWizard profile={profile} onComplete={handleComplete} />
    </div>
  );
};

export default TransferPage;
