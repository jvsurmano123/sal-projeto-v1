import React, { useState } from 'react';
import type { PastureDisponivel, TransferenciaDestino } from '@/types';
import PastoSelector from '../PastoSelector';
import DestinationRow from '../DestinationRow';
import RetiroSelector from '../RetiroSelector';
import { validarDestinos } from '@/utils/validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { mensagemDestinosExcedentes } from '@/hooks/useTransferWizard';

interface DestinationStepProps {
  origemId: string;
  origemNome: string;
  /** Nome do lote que está saindo da origem. */
  loteOrigemNome?: string;
  quantidadeDisponivel: number;
  tipo: 'total' | 'parcial';
  destinos: TransferenciaDestino[];
  onAddDestino: (pasto: PastureDisponivel) => void;
  onRemoveDestino: (pastureDestinoId: string) => void;
  onQuantidadeChange: (pastureDestinoId: string, quantidade: number) => void;
  onNomeLoteChange?: (pastureDestinoId: string, nomeLote: string) => void;
  onTipoChange: (tipo: 'total' | 'parcial') => void;
  isValid: boolean;
  error?: string;
  onRetiroChange: (retiroId: string | null, retiroNome: string) => void;
  onQuantidadeTotalChange: (quantidade: number) => void;
  retiroDestinoId: string | null;
  retiroDestinoNome: string;
  farmId: string;
  /** Usuário logado (escopo do banco local). */
  userId?: string | null;
}

const DestinationStep: React.FC<DestinationStepProps> = ({
  origemId,
  origemNome,
  loteOrigemNome,
  quantidadeDisponivel,
  tipo,
  destinos,
  onAddDestino,
  onRemoveDestino,
  onQuantidadeChange,
  onNomeLoteChange,
  onTipoChange,
  isValid,
  error,
  onRetiroChange,
  onQuantidadeTotalChange,
  retiroDestinoId,
  retiroDestinoNome,
  farmId,
  userId,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showAddDestino, setShowAddDestino] = useState(false);
  const [retiroPanelOpen, setRetiroPanelOpen] = useState(false);

  const somaQuantidades = destinos.reduce((s, d) => s + d.quantidade, 0);
  const destinoIds = new Set(destinos.map((d) => d.pasture_destino_id));

  const handleTipoChange = (novoTipo: 'total' | 'parcial') => {
    if (retiroDestinoId) {
      onRetiroChange(null, '');
    }
    onTipoChange(novoTipo);
    setValidationError(null);
    setShowAddDestino(false);
    setRetiroPanelOpen(false);
  };

  const emFluxoPasto = !retiroDestinoId && !retiroPanelOpen;

  const openRetiroPicker = () => {
    destinos.forEach((d) => onRemoveDestino(d.pasture_destino_id));
    setValidationError(null);
    setShowAddDestino(false);
    setRetiroPanelOpen(true);
  };

  React.useEffect(() => {
    if (tipo === 'parcial' && destinos.length > 0) {
      const hasAnyQuantity = destinos.some((d) => d.quantidade > 0);
      if (!hasAnyQuantity) {
        setValidationError(null);
        return;
      }
      if (somaQuantidades > quantidadeDisponivel) {
        setValidationError(
          `A soma das quantidades (${somaQuantidades}) excede o disponível (${quantidadeDisponivel})`
        );
        return;
      }
      const result = validarDestinos(destinos);
      if (!result.valid) {
        setValidationError(result.errors[0]);
      } else {
        setValidationError(null);
      }
    } else {
      setValidationError(null);
    }
  }, [tipo, destinos, quantidadeDisponivel, somaQuantidades]);

  const displayError = validationError || error || null;

  const handleQuantidadeChange = (pastureDestinoId: string, quantidade: number) => {
    onQuantidadeChange(pastureDestinoId, quantidade);
    if (tipo === 'parcial') {
      const newSoma = destinos.reduce((s, d) => {
        if (d.pasture_destino_id === pastureDestinoId) return s + quantidade;
        return s + d.quantidade;
      }, 0);
      if (newSoma > quantidadeDisponivel) {
        setValidationError(
          `A soma das quantidades (${newSoma}) excede o disponível (${quantidadeDisponivel})`
        );
      } else {
        setValidationError(null);
      }
    }
  };

  const handleAddDestino = (pasto: PastureDisponivel) => {
    if (destinoIds.has(pasto.id)) {
      setValidationError('Este pasto já foi adicionado como destino');
      return;
    }
    onAddDestino(pasto);
    setShowAddDestino(false);
    setValidationError(null);
  };

  const handleRetiroSelect = (retiro: { id: string; name: string }) => {
    onRetiroChange(retiro.id, retiro.name);
    if (tipo === 'total') {
      onQuantidadeTotalChange(quantidadeDisponivel);
    }
    setValidationError(null);
    setRetiroPanelOpen(false);
  };

  const clearRetiroSelection = () => {
    onRetiroChange(null, '');
    setRetiroPanelOpen(true);
  };

  const handleRetiroCardActivate = () => {
    if (retiroDestinoId) {
      clearRetiroSelection();
    } else {
      openRetiroPicker();
    }
  };

  const retiroCardActive = !!retiroDestinoId || retiroPanelOpen;

  const radioCardClass = (isActive: boolean) =>
    cn(
      'flex items-center gap-3.5 p-4.5 rounded-none border-2 cursor-pointer min-h-[64px] transition-all duration-200',
      isActive
        ? 'border-signal bg-card text-signal shadow-sm'
        : 'border-border bg-transparent text-foreground hover:border-border/80'
    );

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[22px] font-extrabold text-foreground leading-tight m-0">
          Para onde vai o gado?
        </h3>
        <p className="text-[15px] text-muted-foreground leading-snug mt-1 mb-5">
          Escolha como quer transferir os animais do pasto {origemNome}
          {loteOrigemNome ? (
            <>
              {' '}
              (lote <strong className="text-foreground">{loteOrigemNome}</strong>)
            </>
          ) : null}
          .
        </p>
      </div>

      {/* Radio cards for tipo */}
      <div className="flex flex-col gap-3 mb-6">
        <label className={radioCardClass(tipo === 'total')}>
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'total'}
            onChange={() => handleTipoChange('total')}
            className="w-[22px] h-[22px] flex-shrink-0 accent-signal"
          />
          <div>
            <div className="font-bold text-[15px]">Transferir tudo</div>
            <div className="text-[13px] mt-1 opacity-80">
              Mover todos os {quantidadeDisponivel} animais para um único pasto
            </div>
          </div>
        </label>

        <label className={radioCardClass(tipo === 'parcial')}>
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'parcial'}
            onChange={() => handleTipoChange('parcial')}
            className="w-[22px] h-[22px] flex-shrink-0 accent-signal"
          />
          <div>
            <div className="font-bold text-[15px]">Dividir o lote</div>
            <div className="text-[13px] mt-1 opacity-80">
              Distribuir os animais entre vários pastos
            </div>
          </div>
        </label>

        <button
          type="button"
          className={cn(radioCardClass(retiroCardActive), 'w-full text-left')}
          onClick={handleRetiroCardActivate}
          aria-pressed={!!retiroDestinoId}
          aria-expanded={retiroPanelOpen && !retiroDestinoId}
          id="retiro-transfer-option"
        >
          <span
            aria-hidden
            className={cn(
              'w-[22px] h-[22px] flex-shrink-0 rounded-none border-2 flex items-center justify-center box-border',
              retiroCardActive ? 'border-signal' : 'border-border'
            )}
          >
            {retiroCardActive && (
              <span className="w-3 h-3 rounded-none bg-signal" />
            )}
          </span>
          <div>
            <div className="font-bold text-[15px]">Transferir para outro Retiro</div>
            <div className="text-[13px] mt-1 opacity-80">
              O gado irá para outra localidade e o capataz destino deverá aprovar e alocar nos pastos.
            </div>
          </div>
        </button>
      </div>

      {/* Retiro picker panel */}
      {retiroPanelOpen && !retiroDestinoId && (
        <div
          id="retiro-picker-panel"
          role="region"
          aria-labelledby="retiro-transfer-option"
          className="mb-4"
        >
          <p className="text-sm font-semibold text-foreground mb-2">Selecione o retiro de destino</p>
          <RetiroSelector
            farmId={farmId}
            userId={userId}
            selectedRetiroId={retiroDestinoId}
            onSelect={handleRetiroSelect}
          />
        </div>
      )}

      {/* Allocation counter for parcial */}
      {emFluxoPasto && tipo === 'parcial' && destinos.length > 0 && (
        <div className="p-3 rounded-lg bg-card border border-border mb-4 flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Distribuídos</span>
          <span
            className={cn(
              'font-bold text-base',
              somaQuantidades > quantidadeDisponivel ? 'text-destructive' : 'text-signal'
            )}
          >
            {somaQuantidades}/{quantidadeDisponivel}
          </span>
        </div>
      )}

      {/* Retiro destination selected */}
      {retiroDestinoId && (
        <div className="mb-6 p-4 rounded-none bg-card border border-border">
          <div className="flex justify-between items-center mb-3">
            <span className="font-bold text-foreground">Retiro Destino: {retiroDestinoNome}</span>
            <Button variant="ghost" size="sm" onClick={clearRetiroSelection} className="text-signal font-semibold">
              Trocar
            </Button>
          </div>

          {tipo === 'parcial' && (
            <div className="mt-4">
              <Label htmlFor="retiro-qtd" className="text-sm font-semibold text-foreground mb-2 block">
                Quantidade a transferir:
              </Label>
              <Input
                id="retiro-qtd"
                type="number"
                min={1}
                max={quantidadeDisponivel}
                onChange={(e) => onQuantidadeTotalChange(parseInt(e.target.value) || 0)}
                className="w-full p-3 rounded-lg bg-secondary border-border text-foreground text-base"
                placeholder={`Máx: ${quantidadeDisponivel}`}
              />
            </div>
          )}

          {tipo === 'total' && (
            <div className="text-sm text-muted-foreground">
              Serão transferidos todos os {quantidadeDisponivel} animais para o {retiroDestinoNome}.
            </div>
          )}
        </div>
      )}

      {/* Pasto flow - parcial type */}
      {emFluxoPasto && tipo === 'parcial' && (
        <div className="mb-4">
          <p className="text-sm text-muted-foreground mb-3">
            {destinos.length === 0
              ? 'Selecione o primeiro pasto de destino:'
              : 'Defina as quantidades para cada destino:'}
          </p>

          {destinos.length > 0 && (
            <div className="flex flex-col gap-3 mb-3">
              {destinos.map((d, index) => (
                <DestinationRow
                  key={`${d.pasture_destino_id}-${index}`}
                  destino={d}
                  onRemove={onRemoveDestino}
                  onQuantityChange={handleQuantidadeChange}
                  maxAvailable={quantidadeDisponivel}
                  canRemove={destinos.length > 1}
                  onNomeLoteChange={onNomeLoteChange}
                  loteOrigemNome={loteOrigemNome}
                />
              ))}
            </div>
          )}

          {!showAddDestino && destinos.length < quantidadeDisponivel && (
            <Button
              variant="outline"
              className="w-full mt-3 py-3.5 border-2 border-dashed border-border text-signal font-bold text-sm min-h-[56px] hover:bg-signal/5 hover:border-signal"
              onClick={() => setShowAddDestino(true)}
            >
              + Adicionar outro pasto
            </Button>
          )}

          {showAddDestino && (
            <div className="mt-3 p-3 rounded-lg bg-card border border-border">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-semibold text-foreground">Selecione o novo destino:</span>
                <Button variant="ghost" size="sm" onClick={() => setShowAddDestino(false)} className="text-muted-foreground">
                  Fechar
                </Button>
              </div>
              <PastoSelector
                selectedPastoId={null}
                excludedPastoIds={[origemId, ...Array.from(destinoIds)]}
                onSelect={handleAddDestino}
                farmId={farmId}
                userId={userId}
              />
            </div>
          )}

          {destinos.length === 0 && !showAddDestino && (
            <PastoSelector
              selectedPastoId={null}
              excludedPastoIds={[origemId]}
              onSelect={handleAddDestino}
              farmId={farmId}
              userId={userId}
            />
          )}
        </div>
      )}

      {/* Pasto flow - total type with destination */}
      {emFluxoPasto && tipo === 'total' && destinos.length === 1 && (
        <div className="mb-4">
          <DestinationRow
            destino={destinos[0]}
            onRemove={onRemoveDestino}
            onQuantityChange={onQuantidadeChange}
            maxAvailable={quantidadeDisponivel}
            canRemove
            hideQuantity
            onNomeLoteChange={onNomeLoteChange}
            loteOrigemNome={loteOrigemNome}
            loteSeraMovido={destinos[0].pasto_vazio === true}
          />
          <div className="mt-2 text-sm text-muted-foreground">
            Todos os {quantidadeDisponivel} animais serão movidos para {destinos[0].pasture_destino_nome}
          </div>
        </div>
      )}

      {/* Pasto flow - total type with 2+ destinations (defesa): permite remover o excedente */}
      {emFluxoPasto && tipo === 'total' && destinos.length > 1 && (
        <div className="mb-4 space-y-3">
          <div role="alert" className="text-sm font-semibold text-destructive">
            {mensagemDestinosExcedentes(destinos.length)}
          </div>
          {destinos.map((d) => (
            <DestinationRow
              key={d.pasture_destino_id}
              destino={d}
              onRemove={onRemoveDestino}
              onQuantityChange={onQuantidadeChange}
              maxAvailable={quantidadeDisponivel}
              canRemove
              hideQuantity
              onNomeLoteChange={onNomeLoteChange}
              loteOrigemNome={loteOrigemNome}
              loteSeraMovido={d.pasto_vazio === true}
            />
          ))}
        </div>
      )}

      {/* Pasto flow - total type without destination */}
      {emFluxoPasto && tipo === 'total' && destinos.length === 0 && (
        <div className="mb-4">
          <p className="text-sm text-muted-foreground mb-3">
            Selecione o pasto de destino:
          </p>
          <PastoSelector
            selectedPastoId={null}
            excludedPastoIds={[origemId, ...destinos.map((d) => d.pasture_destino_id)]}
            onSelect={(pasto) => onAddDestino(pasto)}
            farmId={farmId}
            userId={userId}
          />
        </div>
      )}

      {/* Validation messages */}
      {!isValid && destinos.length === 0 && !retiroDestinoId && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">Nenhum destino selecionado</strong>
            <p className="text-xs text-muted-foreground m-0">Selecione um pasto disponível abaixo para continuar.</p>
          </div>
        </div>
      )}

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">{displayError}</strong>
            <p className="text-xs text-muted-foreground m-0">
              {displayError.includes('excede')
                ? `Insira um valor entre 1 e ${quantidadeDisponivel}.`
                : 'Insira um valor válido maior que zero.'}
            </p>
          </div>
        </div>
      )}

      {error && !displayError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-3.5 bg-destructive/8 border border-destructive border-l-4 border-l-destructive rounded-lg"
        >
          <span className="text-lg font-bold text-destructive flex-shrink-0 leading-none" aria-hidden="true">⚠</span>
          <div>
            <strong className="block text-sm font-bold text-destructive mb-1">{error}</strong>
            <p className="text-xs text-muted-foreground m-0">Tente novamente.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DestinationStep;
