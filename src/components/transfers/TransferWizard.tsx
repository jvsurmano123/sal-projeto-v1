import React, { useCallback, useEffect, useState } from 'react';
import { useTransferWizard } from '../../hooks/useTransferWizard';
import WizardStepper from '../common/WizardStepper';
import OriginStep from './steps/OriginStep';
import DestinationStep from './steps/DestinationStep';
import ReviewStep from './steps/ReviewStep';
import TransferResult from './TransferResult';
import { TransferService } from '../../services/transferService';
import type { PastureDisponivel, Profile, TransferenciaDestino } from '../../types';

interface TransferWizardProps {
  profile: Profile | null;
  onComplete: () => void;
}

const WIZARD_STEPS = [
  { label: 'Origem', description: 'Pasto de origem' },
  { label: 'Destino', description: 'Pasto destino' },
  { label: 'Reviso', description: 'Confirmar' },
];

const TransferWizard: React.FC<TransferWizardProps> = ({ profile, onComplete }) => {
  const wizard = useTransferWizard();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [stepError, setStepError] = useState<string>();
  const [result, setResult] = useState<{
    success: boolean;
    offline: boolean;
    errorMessage?: string;
  } | null>(null);
  const [origemQuantidade, setOrigemQuantidade] = useState(0);

  const handleSelectOrigem = useCallback(
    (pasto: PastureDisponivel) => {
      wizard.actions.setOrigin(pasto.id, pasto.nome);
      wizard.actions.setValidation('origin', true);
      setStepError(undefined);
      if (pasto.lote_quantidade != null) {
        setOrigemQuantidade(pasto.lote_quantidade);
      }
    },
    [wizard.actions]
  );

  const handleAddDestino = useCallback(
    (pasto: PastureDisponivel) => {
      const destino: TransferenciaDestino = {
        pasture_destino_id: pasto.id,
        pasture_destino_nome: pasto.nome,
        quantidade: wizard.state.tipo === 'total' ? wizard.state.quantidadeTotal || origemQuantidade : 0,
      };
      wizard.actions.addDestino(destino);
    },
    [wizard.actions, wizard.state.tipo, wizard.state.quantidadeTotal, origemQuantidade]
  );

  // Auto-set quantidade when tipo is 'total' and origin is selected
  useEffect(() => {
    if (wizard.state.tipo === 'total' && origemQuantidade > 0) {
      wizard.actions.setQuantidadeTotal(origemQuantidade);
    }
  }, [wizard.state.tipo, origemQuantidade, wizard.actions]);

  // Auto-create destination for total transfers
  useEffect(() => {
    if (
      wizard.state.tipo === 'total' &&
      wizard.state.destinos.length === 1 &&
      wizard.state.destinos[0].pasture_destino_id
    ) {
      const d = wizard.state.destinos[0];
      if (d.quantidade === 0) {
        wizard.actions.updateDestinoQuantidade(d.pasture_destino_id, origemQuantidade);
      }
    }
  }, [origemQuantidade, wizard.state.tipo, wizard.state.destinos, wizard.actions]);

  const validateDestination = useCallback(() => {
    const { destinos, tipo } = wizard.state;
    if (destinos.length === 0) return false;

    if (tipo === 'total') {
      const d = destinos[0];
      if (!d.pasture_destino_id) return false;
      wizard.actions.updateDestinoQuantidade(d.pasture_destino_id, origemQuantidade);
      wizard.actions.setQuantidadeTotal(origemQuantidade);
      return true;
    } else {
      const soma = destinos.reduce((sum, d) => sum + d.quantidade, 0);
      if (soma <= 0) return false;
      if (soma > origemQuantidade) {
        setStepError(
          `A soma das quantidades (${soma}) excede o disponivel na origem (${origemQuantidade})`
        );
        return false;
      }
      wizard.actions.setQuantidadeTotal(soma);
      return true;
    }
  }, [wizard.state, wizard.actions, origemQuantidade]);

  const handleNextStep = useCallback(() => {
    setStepError(undefined);

    if (wizard.currentStep === 'origin') {
      if (!wizard.state.pastureOrigemId) {
        wizard.actions.setValidation('origin', false);
        return;
      }
      wizard.actions.setValidation('origin', true);
    }

    if (wizard.currentStep === 'destination') {
      if (!validateDestination()) {
        wizard.actions.setValidation('destination', false);
        return;
      }
      wizard.actions.setValidation('destination', true);
    }

    wizard.actions.nextStep();
  }, [wizard, validateDestination]);

  const handleConfirm = useCallback(async () => {
    setIsSubmitting(true);
    setSubmitError(undefined);

    try {
      const result = await TransferService.criarTransferencia({
        pastureOrigemId: wizard.state.pastureOrigemId!,
        tipo: wizard.state.tipo,
        quantidadeTotal: wizard.state.quantidadeTotal,
        destinos: wizard.state.destinos,
        usuarioId: profile?.id || '',
        usuarioNome: profile?.full_name || 'Usurio',
      });

      setResult({
        success: result.success,
        offline: result.offline || false,
        errorMessage: result.error,
      });
    } catch (err: any) {
      setSubmitError(err.message || 'Erro ao realizar transferncia');
    } finally {
      setIsSubmitting(false);
    }
  }, [wizard.state, profile]);

  const handleReset = useCallback(() => {
    wizard.actions.reset();
    setResult(null);
    setSubmitError(undefined);
    setStepError(undefined);
    setOrigemQuantidade(0);
  }, [wizard.actions]);

  if (result) {
    return (
      <TransferResult
        success={result.success}
        offline={result.offline}
        errorMessage={result.errorMessage}
        onNewTransfer={handleReset}
        onBackToPastures={onComplete}
      />
    );
  }

  const stepIndex = wizard.currentStepIndex;
  const completedSteps = Array.from(
    { length: stepIndex },
    (_, i) => i
  );

  return (
    <div>
      <WizardStepper
        steps={WIZARD_STEPS}
        currentStep={stepIndex}
        completedSteps={completedSteps}
      />

      <div style={{ minHeight: '300px' }}>
        {wizard.currentStep === 'origin' && (
          <OriginStep
            selectedPastoId={wizard.state.pastureOrigemId}
            onSelect={handleSelectOrigem}
            isValid={wizard.state.validation.origin}
            error={stepError}
          />
        )}

        {wizard.currentStep === 'destination' && (
          <DestinationStep
            origemId={wizard.state.pastureOrigemId || ''}
            origemNome={wizard.state.pastureOrigemNome}
            quantidadeDisponivel={origemQuantidade}
            tipo={wizard.state.tipo}
            destinos={wizard.state.destinos}
            onAddDestino={handleAddDestino}
            onRemoveDestino={wizard.actions.removeDestino}
            onQuantidadeChange={wizard.actions.updateDestinoQuantidade}
            onTipoChange={wizard.actions.setTipo}
            isValid={wizard.state.validation.destination}
            error={stepError}
          />
        )}

        {wizard.currentStep === 'review' && (
          <ReviewStep
            origemNome={wizard.state.pastureOrigemNome}
            tipo={wizard.state.tipo}
            quantidadeTotal={wizard.state.quantidadeTotal}
            destinos={wizard.state.destinos}
            quantidadeDisponivel={origemQuantidade}
            onConfirm={handleConfirm}
            onBack={wizard.actions.prevStep}
            isSubmitting={isSubmitting}
            error={submitError}
          />
        )}
      </div>

      {/* Navigation buttons for origin and destination */}
      {(wizard.currentStep === 'origin' || wizard.currentStep === 'destination') && (
        <div
          style={{
            display: 'flex',
            gap: '12px',
            justifyContent: 'flex-end',
            marginTop: '24px',
          }}
        >
          {wizard.canGoPrev && (
            <button
              onClick={wizard.actions.prevStep}
              style={{
                padding: '14px 28px',
                borderRadius: '8px',
                border: '2px solid var(--border, #E0E0E0)',
                background: 'var(--bg-primary, #FFFFFF)',
                color: 'var(--text-primary, #000000)',
                fontSize: '16px',
                fontWeight: 600,
                cursor: 'pointer',
                minHeight: '56px',
              }}
            >
              Voltar
            </button>
          )}
          <button
            onClick={handleNextStep}
            style={{
              padding: '14px 28px',
              borderRadius: '8px',
              border: 'none',
              background:
                wizard.canGoNext ||
                (wizard.currentStep === 'origin' && wizard.state.pastureOrigemId)
                  ? 'var(--accent, #2E7D32)'
                  : 'var(--border, #E0E0E0)',
              color: '#FFFFFF',
              fontSize: '16px',
              fontWeight: 700,
              cursor:
                wizard.canGoNext ||
                (wizard.currentStep === 'origin' && wizard.state.pastureOrigemId)
                  ? 'pointer'
                  : 'not-allowed',
              minHeight: '56px',
            }}
          >
            Avanar
          </button>
        </div>
      )}
    </div>
  );
};

export default TransferWizard;
