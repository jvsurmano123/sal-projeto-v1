import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTransferWizard, mensagemDestinosExcedentes, destinoBloqueiaAvanco } from '@/hooks/useTransferWizard';
import { TransferService } from '@/services/transferService';
import { aplicarVisaoOtimista } from '@/lib/outbox';
import type { PastureDisponivel, Profile, TransferenciaDestino } from '@/types';
import { TransferStepper, type TransferWizardPhase } from './TransferStepper';
import OriginStep from './steps/OriginStep';
import DestinationStep from './steps/DestinationStep';
import ReviewStep from './steps/ReviewStep';
import TransferResult, { type TransferResultStatus } from './TransferResult';
import { Button } from '@/components/ui/button';
import { isPastoVazio, nomeDoLoteDoPasto } from '../lib/executarTransferenciaRpc';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';
import { useEscopo } from '@/hooks/useBancoLocal';

interface TransferWizardPageProps {
  profile: Profile | null;
  onComplete: () => void;
  /** Abre a tela de Pendências (usada no resultado incerto). */
  onVerPendencias?: () => void;
  onPhaseChange?: (phase: TransferWizardPhase) => void;
}

export const TransferWizardPage: React.FC<TransferWizardPageProps> = ({
  profile,
  onComplete,
  onVerPendencias,
  onPhaseChange,
}) => {
  const wizard = useTransferWizard();
  // Pastos e lotes vêm do banco local deste escopo (fazenda + usuário)
  const escopo = useEscopo(profile);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [stepError, setStepError] = useState<string>();
  const [result, setResult] = useState<{
    status: TransferResultStatus;
    errorMessage?: string;
  } | null>(null);
  const [origemQuantidade, setOrigemQuantidade] = useState(0);
  /**
   * Nome REAL do lote de origem (coluna `lote_nome`). Caches antigos só têm
   * `lote_tipo_animal` (a categoria, ex. "novilha"): esse valor serve para mostrar,
   * mas não pode ir como `nome_lote`, senão o servidor renomeia o lote movido.
   */
  const [loteOrigemNomeReal, setLoteOrigemNomeReal] = useState('');
  /**
   * Lote e quantidade da origem como vieram do servidor/cache. O máximo
   * transferível desconta o que ainda não subiu (mortes, saídas e
   * transferências feitas offline) pela visão otimista da outbox.
   */
  const origemBaseRef = useRef<{ loteId: string | null; quantidade: number }>({
    loteId: null,
    quantidade: 0,
  });

  /** Máximo transferível da origem já descontando os lançamentos não enviados. */
  const calcularMaximoOrigem = useCallback(async (): Promise<number> => {
    const { loteId, quantidade } = origemBaseRef.current;
    if (!loteId) return Math.max(0, quantidade);
    try {
      const [lote] = await aplicarVisaoOtimista([{ id: loteId, animal_count: quantidade }]);
      // Lote excluído offline some da visão: nada a transferir.
      return Math.max(0, lote?.animal_count ?? 0);
    } catch (err) {
      console.warn('[Transferência] Visão otimista indisponível, usando a quantidade do servidor:', err);
      return Math.max(0, quantidade);
    }
  }, []);

  const handleSelectOrigem = useCallback(
    (pasto: PastureDisponivel) => {
      wizard.actions.setOrigin(pasto.id, pasto.nome, pasto.retiro_nome || '', {
        id: pasto.lote_id,
        nome: nomeDoLoteDoPasto(pasto),
      });
      setLoteOrigemNomeReal(pasto.lote_nome?.trim() || '');
      wizard.actions.setValidation('origin', true);
      setStepError(undefined);
      // Sempre atualiza: antes, um pasto sem quantidade mantinha a do pasto escolhido antes.
      const base = { loteId: pasto.lote_id ?? null, quantidade: pasto.lote_quantidade ?? 0 };
      origemBaseRef.current = base;
      setOrigemQuantidade(base.quantidade);
      calcularMaximoOrigem().then((maximo) => {
        // Só aplica se a origem não mudou enquanto calculava.
        if (origemBaseRef.current === base) setOrigemQuantidade(maximo);
      });
    },
    [wizard.actions, calcularMaximoOrigem]
  );

  const handleAddDestino = useCallback(
    (pasto: PastureDisponivel) => {
      const vazio = isPastoVazio(pasto);
      const destino: TransferenciaDestino = {
        pasture_destino_id: pasto.id,
        pasture_destino_nome: pasto.nome,
        quantidade: wizard.state.tipo === 'total' ? origemQuantidade : 0,
        pasto_vazio: vazio,
        // Destino vazio: o lote novo (ou movido) leva o nome do lote de origem, editável.
        // Só pré-preenche com o nome real; sem ele, o campo fica vazio (o servidor usa o
        // nome atual do lote) e `nome_lote` só vai se o usuário digitar.
        nome_lote: vazio && loteOrigemNomeReal ? loteOrigemNomeReal : undefined,
        lote_atual_nome: vazio ? null : nomeDoLoteDoPasto(pasto) || null,
        // Só no app (não vai para a RPC): lote que recebe os animais, para o efeito otimista.
        lote_destino_id: vazio ? null : pasto.lote_id,
      };
      wizard.actions.addDestino(destino);
    },
    [wizard.actions, wizard.state.tipo, loteOrigemNomeReal, origemQuantidade]
  );

  // Sync quantidadeTotal when tipo is 'total'
  useEffect(() => {
    if (wizard.state.tipo === 'total' && origemQuantidade > 0) {
      wizard.actions.setQuantidadeTotal(origemQuantidade);
    }
  }, [wizard.state.tipo, origemQuantidade, wizard.actions.setQuantidadeTotal]);

  // Sync destination quantity when tipo is 'total'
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

  // Notify parent of phase changes
  useEffect(() => {
    if (!onPhaseChange) return;
    if (result) {
      onPhaseChange('result');
    } else {
      onPhaseChange(wizard.currentStep);
    }
  }, [wizard.currentStep, result, onPhaseChange]);

  const validateDestination = useCallback((maximoOrigem: number) => {
    const { destinos, tipo } = wizard.state;

    if (maximoOrigem <= 0) {
      setStepError('O pasto de origem não tem animais para transferir');
      return false;
    }

    if (destinos.length === 0) {
      setStepError('Selecione pelo menos um pasto de destino');
      return false;
    }

    if (tipo === 'total') {
      if (destinos.length !== 1) {
        setStepError(mensagemDestinosExcedentes(destinos.length));
        return false;
      }
      const d = destinos[0];
      if (!d.pasture_destino_id) {
        setStepError('Destino inválido');
        return false;
      }
      wizard.actions.updateDestinoQuantidade(d.pasture_destino_id, maximoOrigem);
      wizard.actions.setQuantidadeTotal(maximoOrigem);
      return true;
    } else {
      const soma = destinos.reduce((sum, d) => sum + d.quantidade, 0);

      if (soma <= 0) {
        setStepError('Defina a quantidade para pelo menos um destino');
        return false;
      }

      if (soma > maximoOrigem) {
        setStepError(
          `A soma das quantidades (${soma}) excede o disponível na origem (${maximoOrigem})`
        );
        return false;
      }

      const destinosSemQuantidade = destinos.filter((d) => d.quantidade <= 0);
      if (destinosSemQuantidade.length > 0) {
        setStepError('Todos os destinos devem ter quantidade maior que zero');
        return false;
      }

      if (destinos.some((d) => !Number.isInteger(d.quantidade))) {
        setStepError('As quantidades devem ser números inteiros');
        return false;
      }

      wizard.actions.setQuantidadeTotal(soma);
      return true;
    }
  }, [wizard.state, wizard.actions]);

  const validateRetiroDestination = useCallback((maximoOrigem: number) => {
    const { retiroDestinoId, quantidadeTotal, tipo } = wizard.state;

    if (!retiroDestinoId) {
      setStepError('Selecione um retiro de destino');
      return false;
    }

    if (maximoOrigem <= 0) {
      setStepError('O pasto de origem não tem animais para transferir');
      return false;
    }

    if (tipo === 'total') {
      wizard.actions.setQuantidadeTotal(maximoOrigem);
      return true;
    } else {
      if (quantidadeTotal <= 0) {
        setStepError('Defina a quantidade para transferir');
        return false;
      }
      if (quantidadeTotal > maximoOrigem) {
        setStepError(`Quantidade excede o disponível (${maximoOrigem})`);
        return false;
      }
      return true;
    }
  }, [wizard.state, wizard.actions]);

  const handleNextStep = useCallback(async () => {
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
      // Recalcula na hora: uma morte ou saída lançada offline depois de escolher
      // a origem também tira animais do máximo transferível.
      const maximo = await calcularMaximoOrigem();
      if (maximo !== origemQuantidade) setOrigemQuantidade(maximo);
      const isRetreatTransfer = !!wizard.state.retiroDestinoId;
      const isValid = isRetreatTransfer
        ? validateRetiroDestination(maximo)
        : validateDestination(maximo);

      if (!isValid) {
        wizard.actions.setValidation('destination', false);
        return;
      }
      wizard.actions.setValidation('destination', true);
      wizard.actions.nextStep();
      return;
    }
  }, [wizard, validateDestination, validateRetiroDestination, calcularMaximoOrigem, origemQuantidade]);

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
        loteOrigemId: wizard.state.loteOrigemId,
        loteOrigemNome: wizard.state.loteOrigemNome || null,
      });

      setResult({
        status: !result.success
          ? 'erro'
          : result.offline
          ? result.incerto
          ? 'incerto'
          : 'offline'
          : result.status === 'aguardando_aprovacao'
          ? 'aguardando_aprovacao'
          : 'concluida',
        errorMessage: result.error,
      });
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error && err.message ? err.message : 'Erro ao realizar transferência'
      );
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
    setLoteOrigemNomeReal('');
    origemBaseRef.current = { loteId: null, quantidade: 0 };
  }, [wizard.actions]);

  // Result view
  if (result) {
    return (
      <div>
        <TransferStepper currentStep="result" />
        <TransferResult
          status={result.status}
          errorMessage={result.errorMessage}
          retiroDestinoNome={wizard.state.retiroDestinoNome || undefined}
          onNewTransfer={handleReset}
          onViewPending={onVerPendencias}
          onBackToPastures={onComplete}
        />
      </div>
    );
  }

  const isNextDisabled =
    wizard.currentStep === 'origin'
      ? !wizard.state.pastureOrigemId
      : wizard.currentStep === 'destination'
      ? destinoBloqueiaAvanco(wizard.state)
      : false;

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <SeloIdadeDados escopo={escopo} />
      </div>
      <TransferStepper currentStep={wizard.currentStep} />
      <div className="mb-8" />

      <div key={wizard.currentStep}>
        {wizard.currentStep === 'origin' && (
          <OriginStep
            selectedPastoId={wizard.state.pastureOrigemId}
            loteOrigemNome={wizard.state.loteOrigemNome}
            quantidadeOrigem={wizard.state.pastureOrigemId ? origemQuantidade : undefined}
            onSelect={handleSelectOrigem}
            isValid={wizard.state.validation.origin}
            error={stepError}
            farmId={profile?.farm_id}
            userId={profile?.id}
          />
        )}

        {wizard.currentStep === 'destination' && (
          <DestinationStep
            origemId={wizard.state.pastureOrigemId || ''}
            origemNome={wizard.state.pastureOrigemNome}
            loteOrigemNome={wizard.state.loteOrigemNome}
            quantidadeDisponivel={origemQuantidade}
            tipo={wizard.state.tipo}
            destinos={wizard.state.destinos}
            onAddDestino={handleAddDestino}
            onRemoveDestino={wizard.actions.removeDestino}
            onQuantidadeChange={wizard.actions.updateDestinoQuantidade}
            onNomeLoteChange={wizard.actions.updateDestinoNomeLote}
            onTipoChange={wizard.actions.setTipo}
            onRetiroChange={wizard.actions.setRetiroDestino}
            onQuantidadeTotalChange={wizard.actions.setQuantidadeTotal}
            retiroDestinoId={wizard.state.retiroDestinoId}
            retiroDestinoNome={wizard.state.retiroDestinoNome}
            farmId={profile?.farm_id || ''}
            userId={profile?.id}
            isValid={wizard.state.validation.destination}
            error={stepError}
          />
        )}

        {wizard.currentStep === 'review' && (
          <ReviewStep
            origemNome={wizard.state.pastureOrigemNome}
            loteOrigemNome={wizard.state.loteOrigemNome}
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

      {/* Botões de navegação. No mobile ficam presos no rodapé da área rolável, logo
          acima do menu inferior (o padding-bottom do AppLayout reserva o espaço dele). */}
      {(wizard.currentStep === 'origin' || wizard.currentStep === 'destination') && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap gap-3 border-t border-border bg-background px-4 py-3 md:static md:mx-0 md:mt-0 md:border-t-0 md:bg-transparent md:px-0 md:pb-0 md:pt-4">
          {wizard.canGoPrev && (
            <Button
              variant="outline"
              onClick={wizard.actions.prevStep}
              className="flex-1 py-3 rounded-none font-bold"
            >
              Voltar
            </Button>
          )}
          <Button
            onClick={handleNextStep}
            disabled={isNextDisabled}
            className="flex-[2] py-3 rounded-none font-bold bg-primary text-primary-foreground hover:bg-signal/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {wizard.currentStep === 'origin' ? 'Continuar' : 'Revisar Transferência'}
          </Button>
        </div>
      )}
    </div>
  );
};

export default TransferWizardPage;
