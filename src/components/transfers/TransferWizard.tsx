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
      wizard.actions.setOrigin(pasto.id, pasto.nome, pasto.retiro_nome || '');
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
        quantidade: wizard.state.tipo === 'total' ? origemQuantidade : 0,
      };
      wizard.actions.addDestino(destino);
    },
    [wizard.actions, wizard.state.tipo, origemQuantidade]
  );

  // Auto-set quantidade when tipo is 'total' and origin is selected
  useEffect(() => {
    if (wizard.state.tipo === 'total' && origemQuantidade > 0) {
      wizard.actions.setQuantidadeTotal(origemQuantidade);
    }
  }, [wizard.state.tipo, origemQuantidade, wizard.actions.setQuantidadeTotal]);

  // Auto-update destination quantity for total transfers
  useEffect(() => {
    if (
      wizard.state.tipo === 'total' &&
      wizard.state.destinos.length === 1 &&
      wizard.state.destinos[0].pasture_destino_id &&
      origemQuantidade > 0
    ) {
      const d = wizard.state.destinos[0];
      if (d.quantidade !== origemQuantidade) {
        wizard.actions.updateDestinoQuantidade(d.pasture_destino_id, origemQuantidade);
      }
    }
  }, [origemQuantidade, wizard.state.tipo, wizard.state.destinos, wizard.actions.updateDestinoQuantidade]);

  const validateDestination = useCallback(() => {
    const { destinos, tipo } = wizard.state;

    // Deve ter pelo menos 1 destino
    if (destinos.length === 0) {
      setStepError('Selecione pelo menos um pasto de destino');
      return false;
    }

    if (tipo === 'total') {
      // Transferência total: deve ter exatamente 1 destino
      if (destinos.length !== 1) {
        setStepError('Transferência total permite apenas um destino');
        return false;
      }
      const d = destinos[0];
      if (!d.pasture_destino_id) {
        setStepError('Destino inválido');
        return false;
      }
      // Garantir que a quantidade está correta
      wizard.actions.updateDestinoQuantidade(d.pasture_destino_id, origemQuantidade);
      wizard.actions.setQuantidadeTotal(origemQuantidade);
      return true;
    } else {
      // Transferência parcial: validar quantidades
      const soma = destinos.reduce((sum, d) => sum + d.quantidade, 0);

      if (soma <= 0) {
        setStepError('Defina a quantidade para pelo menos um destino');
        return false;
      }

      if (soma > origemQuantidade) {
        setStepError(
          `A soma das quantidades (${soma}) excede o disponível na origem (${origemQuantidade})`
        );
        return false;
      }

      // Verificar se todos os destinos têm quantidade válida
      const destinosSemQuantidade = destinos.filter(d => d.quantidade <= 0);
      if (destinosSemQuantidade.length > 0) {
        setStepError('Todos os destinos devem ter quantidade maior que zero');
        return false;
      }

      wizard.actions.setQuantidadeTotal(soma);
      return true;
    }
  }, [wizard.state, wizard.actions, origemQuantidade]);

  const validateRetiroDestination = useCallback(() => {
    const { retiroDestinoId, quantidadeTotal, tipo } = wizard.state;

    if (!retiroDestinoId) {
      setStepError('Selecione um retiro de destino');
      return false;
    }

    if (tipo === 'total') {
      wizard.actions.setQuantidadeTotal(origemQuantidade);
      return true;
    } else {
      // For now, inter-retreat transfers are total or a fixed amount.
      // If we allow dividing for multiple retreats, we'd need more logic.
      // But the requirement says "send whole lot or just a quantity".
      if (quantidadeTotal <= 0) {
        setStepError('Defina a quantidade para transferir');
        return false;
      }
      if (quantidadeTotal > origemQuantidade) {
        setStepError(`Quantidade excede o disponível (${origemQuantidade})`);
        return false;
      }
      return true;
    }
  }, [wizard.state, wizard.actions, origemQuantidade]);

  const handleNextStep = useCallback(() => {
    setStepError(undefined);

    if (wizard.currentStep === 'origin') {
      if (!wizard.state.pastureOrigemId) {
        setStepError('Selecione um pasto de origem para continuar');
        wizard.actions.setValidation('origin', false);
        return;
      }
      wizard.actions.setValidation('origin', true);
      wizard.actions.nextStep();
      return;
    }

    if (wizard.currentStep === 'destination') {
      const isRetreatTransfer = !!wizard.state.retiroDestinoId;
      const isValid = isRetreatTransfer ? validateRetiroDestination() : validateDestination();
      
      if (!isValid) {
        wizard.actions.setValidation('destination', false);
        return;
      }
      wizard.actions.setValidation('destination', true);
      wizard.actions.nextStep();
      return;
    }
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
        usuarioNome: profile?.full_name || 'Usuário',
        farmId: profile?.farm_id || '',
        retiroOrigemNome: wizard.state.retiroOrigemNome,
        pastureOrigemNome: wizard.state.pastureOrigemNome,
        retiroDestinoId: wizard.state.retiroDestinoId || undefined,
        retiroDestinoNome: wizard.state.retiroDestinoNome || undefined,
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
            onRetiroChange={wizard.actions.setRetiroDestino}
            onQuantidadeTotalChange={wizard.actions.setQuantidadeTotal}
            retiroDestinoId={wizard.state.retiroDestinoId}
            retiroDestinoNome={wizard.state.retiroDestinoNome}
            farmId={profile?.farm_id || ''}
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
            retiroDestinoNome={wizard.state.retiroDestinoNome}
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
            disabled={
              wizard.currentStep === 'origin'
                ? !wizard.state.pastureOrigemId
                : wizard.currentStep === 'destination'
                ? (wizard.state.destinos.length === 0 && !wizard.state.retiroDestinoId)
                : false
            }
            style={{
              padding: '14px 28px',
              borderRadius: '8px',
              border: 'none',
              background:
                (wizard.currentStep === 'origin' && wizard.state.pastureOrigemId) ||
                (wizard.currentStep === 'destination' && wizard.state.destinos.length > 0)
                  ? 'var(--accent, #2E7D32)'
                  : 'var(--border, #E0E0E0)',
              color: '#FFFFFF',
              fontSize: '16px',
              fontWeight: 700,
              cursor:
                (wizard.currentStep === 'origin' && wizard.state.pastureOrigemId) ||
                (wizard.currentStep === 'destination' && (wizard.state.destinos.length > 0 || wizard.state.retiroDestinoId))
                  ? 'pointer'
                  : 'not-allowed',
              minHeight: '56px',
            }}
          >
            {wizard.currentStep === 'origin' ? 'Continuar' : 'Revisar Transferência'}
          </button>
        </div>
      )}
    </div>
  );
};

export default TransferWizard;
