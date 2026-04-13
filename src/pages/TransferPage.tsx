import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Profile } from '../types';
import TransferWizard, { type TransferWizardPhase } from '../components/transfers/TransferWizard';
import OfflineIndicator from '../components/transfers/OfflineIndicator';
import { ArrowLeft, ArrowRight, ClipboardCheck, MapPin } from 'lucide-react';

interface TransferPageProps {
  profile: Profile | null;
}

const FLOW_STEPS = [
  { key: 'origin' as const, label: 'Origem' },
  { key: 'destination' as const, label: 'Destino' },
  { key: 'review' as const, label: 'Revisão' },
];

const FLOW_HINTS: Record<TransferWizardPhase, string> = {
  origin: 'Etapa atual: escolha o pasto de origem abaixo.',
  destination: 'Etapa atual: defina para onde o lote vai.',
  review: 'Etapa atual: confira os dados e confirme a transferência.',
  result: 'Veja o resultado da operação abaixo.',
};

const TransferPage: React.FC<TransferPageProps> = ({ profile }) => {
  const navigate = useNavigate();
  const [flowPhase, setFlowPhase] = useState<TransferWizardPhase>('origin');

  const handleComplete = () => {
    navigate('/pastos');
  };

  const activeIndex = useMemo(() => {
    if (flowPhase === 'result') return -1;
    return FLOW_STEPS.findIndex((s) => s.key === flowPhase);
  }, [flowPhase]);

  const hintText = FLOW_HINTS[flowPhase];

  return (
    <div className="transfer-page">
      <div className="transfer-page-toolbar">
        <button
          type="button"
          className="transfer-nav-back"
          onClick={() => navigate('/pastos')}
          aria-label="Voltar para Pastos"
        >
          <ArrowLeft size={22} aria-hidden />
          <span>Pastos</span>
        </button>
      </div>

      <header className="transfer-page-hero">
        <p className="transfer-kicker">Operação de pasto</p>
        <h1 className="transfer-title">Transferir lote</h1>
        <p className="transfer-subtitle">
          Mova os animais de um pasto para outro de forma rápida e segura.
        </p>

        <div className="transfer-flow-anchor" aria-hidden="true">
          {FLOW_STEPS.map((step, i) => {
            const isDone =
              flowPhase === 'result' || (activeIndex >= 0 && i < activeIndex);
            const isActive = flowPhase !== 'result' && activeIndex === i;
            const segmentDone =
              i > 0 && (flowPhase === 'result' || activeIndex >= i);

            return (
              <React.Fragment key={step.key}>
                {i > 0 && (
                  <div
                    className={`transfer-flow-connector${segmentDone ? ' transfer-flow-connector--progress' : ''}`}
                    aria-hidden
                  >
                    <span
                      className={`transfer-flow-line${segmentDone ? ' transfer-flow-line--done' : ''}`}
                    />
                    <ArrowRight className="transfer-flow-arrow" size={20} strokeWidth={2.5} />
                    <span
                      className={`transfer-flow-line${segmentDone ? ' transfer-flow-line--done' : ''}`}
                    />
                  </div>
                )}
                <div
                  className={`transfer-flow-node${isActive ? ' transfer-flow-node--active' : ''}${isDone ? ' transfer-flow-node--done' : ''}`}
                >
                  {step.key === 'review' ? (
                    <ClipboardCheck className="transfer-flow-icon" size={20} strokeWidth={2.25} />
                  ) : (
                    <MapPin className="transfer-flow-icon" size={20} strokeWidth={2.25} />
                  )}
                  <span className="transfer-flow-label">{step.label}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <p className="transfer-flow-hint" aria-live="polite">
          {hintText}
        </p>
      </header>

      <OfflineIndicator />

      <div className="transfer-wizard-shell">
        <TransferWizard profile={profile} onComplete={handleComplete} onPhaseChange={setFlowPhase} />
      </div>
    </div>
  );
};

export default TransferPage;
