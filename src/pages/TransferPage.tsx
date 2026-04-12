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
    <div className="transfer-page">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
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
            padding: '12px',
            minHeight: '48px',
            borderRadius: '10px',
          }}
          aria-label="Voltar para Pastos"
        >
          <ArrowLeft size={22} />
          <span>Pastos</span>
        </button>
        <SyncStatusIndicator />
      </div>

      <h1 className="transfer-title">
        Transferência de Gado
      </h1>
      <p className="transfer-subtitle">
        Mova os animais de um pasto para outro de forma rápida e segura.
      </p>

      <TransferWizard profile={profile} onComplete={handleComplete} />
    </div>
  );
};

export default TransferPage;
