import React, { useState } from 'react';
import type { PastureDisponivel, TransferenciaDestino } from '../../../types';
import PastoSelector from '../PastoSelector';
import DestinationRow from '../DestinationRow';
import ValidationMessage from '../../../components/common/ValidationMessage';
import { validarDestinos } from '../../../utils/validation';

interface DestinationStepProps {
  origemId: string;
  origemNome: string;
  quantidadeDisponivel: number;
  tipo: 'total' | 'parcial';
  destinos: TransferenciaDestino[];
  onAddDestino: (pasto: PastureDisponivel) => void;
  onRemoveDestino: (pastureDestinoId: string) => void;
  onQuantidadeChange: (pastureDestinoId: string, quantidade: number) => void;
  onTipoChange: (tipo: 'total' | 'parcial') => void;
  isValid: boolean;
  error?: string;
}

const DestinationStep: React.FC<DestinationStepProps> = ({
  origemId,
  origemNome,
  quantidadeDisponivel,
  tipo,
  destinos,
  onAddDestino,
  onRemoveDestino,
  onQuantidadeChange,
  onTipoChange,
  isValid,
  error,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showAddDestino, setShowAddDestino] = useState(false);

  const somaQuantidades = destinos.reduce((s, d) => s + d.quantidade, 0);
  const destinoIds = new Set(destinos.map((d) => d.pasture_destino_id));

  const handleTipoChange = (novoTipo: 'total' | 'parcial') => {
    onTipoChange(novoTipo);
    setValidationError(null);
    setShowAddDestino(false);
  };

  // Validation for parcial type (single or multi destination)
  React.useEffect(() => {
    if (tipo === 'parcial' && destinos.length > 0) {
      const hasAnyQuantity = destinos.some((d) => d.quantidade > 0);
      if (!hasAnyQuantity) {
        setValidationError(null);
        return;
      }

      // Check sum exceeds available
      if (somaQuantidades > quantidadeDisponivel) {
        setValidationError(
          `A soma das quantidades (${somaQuantidades}) excede o disponivel (${quantidadeDisponivel})`
        );
        return;
      }

      // Validate individual quantities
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
          `A soma das quantidades (${newSoma}) excede o disponivel (${quantidadeDisponivel})`
        );
      } else {
        setValidationError(null);
      }
    }
  };

  const handleAddDestino = (pasto: PastureDisponivel) => {
    if (destinoIds.has(pasto.id)) {
      setValidationError('Este pasto ja foi adicionado como destino');
      return;
    }
    onAddDestino(pasto);
    setShowAddDestino(false);
    setValidationError(null);
  };

  return (
    <div>
      <h3
        style={{
          margin: '0 0 6px 0',
          fontSize: '22px',
          fontWeight: 800,
          color: 'var(--text-primary, #000000)',
          lineHeight: 1.2,
        }}
      >
        Para onde vai o gado?
      </h3>
      <p
        style={{
          margin: '0 0 20px 0',
          fontSize: '15px',
          color: 'var(--text-secondary, #616161)',
          lineHeight: 1.4,
        }}
      >
        Escolha como quer transferir os animais do pasto {origemNome}.
      </p>

      {/* Radio buttons for tipo */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <label
          className="tipo-radio-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '18px',
            borderRadius: '12px',
            border: `2px solid ${tipo === 'total' ? 'var(--accent, #2E7D32)' : 'var(--border, #E0E0E0)'}`,
            background: tipo === 'total' ? 'var(--bg-secondary, #F5F5F5)' : 'transparent',
            cursor: 'pointer',
            minHeight: '64px',
          }}
        >
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'total'}
            onChange={() => handleTipoChange('total')}
            style={{ width: '22px', height: '22px', flexShrink: 0 }}
          />
          <div>
            <div className="tipo-radio-title">
              Transferir tudo
            </div>
            <div className="tipo-radio-desc">
              Mover todos os {quantidadeDisponivel} animais para um único pasto
            </div>
          </div>
        </label>

        <label
          className="tipo-radio-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '18px',
            borderRadius: '12px',
            border: `2px solid ${tipo === 'parcial' ? 'var(--accent, #2E7D32)' : 'var(--border, #E0E0E0)'}`,
            background: tipo === 'parcial' ? 'var(--bg-secondary, #F5F5F5)' : 'transparent',
            cursor: 'pointer',
            minHeight: '64px',
          }}
        >
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'parcial'}
            onChange={() => handleTipoChange('parcial')}
            style={{ width: '22px', height: '22px', flexShrink: 0 }}
          />
          <div>
            <div className="tipo-radio-title">
              Dividir o lote
            </div>
            <div className="tipo-radio-desc">
              Distribuir os animais entre vários pastos
            </div>
          </div>
        </label>
      </div>

      {/* Visual counter for allocated */}
      {tipo === 'parcial' && destinos.length > 0 && (
        <div className="allocation-counter">
          <span className="allocation-counter-label">
            Distribuídos
          </span>
          <span
            className={`allocation-counter-value ${somaQuantidades > quantidadeDisponivel ? 'allocation-counter-value-error' : ''}`}
          >
            {somaQuantidades}/{quantidadeDisponivel}
          </span>
        </div>
      )}

      {tipo === 'parcial' && (
        <div style={{ marginBottom: '16px' }}>
          <p
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary, #616161)',
              marginBottom: '12px',
            }}
          >
            {destinos.length === 0
              ? 'Selecione o primeiro pasto de destino:'
              : 'Defina as quantidades para cada destino:'}
          </p>

          {/* Destination rows */}
          {destinos.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '12px' }}>
              {destinos.map((d, index) => (
                <DestinationRow
                  key={`${d.pasture_destino_id}-${index}`}
                  destino={d}
                  onRemove={onRemoveDestino}
                  onQuantityChange={handleQuantidadeChange}
                  maxAvailable={quantidadeDisponivel}
                  canRemove={destinos.length > 1}
                />
              ))}
            </div>
          )}

          {/* Add destination button */}
          {!showAddDestino && destinos.length < quantidadeDisponivel && (
            <button
              onClick={() => setShowAddDestino(true)}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '8px',
                border: '2px dashed var(--border, #E0E0E0)',
                background: 'transparent',
                color: 'var(--accent, #2E7D32)',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                marginTop: destinos.length > 0 ? '12px' : '0',
                minHeight: '56px',
              }}
            >
              + Adicionar outro pasto
            </button>
          )}

          {/* PastoSelector for adding new destination */}
          {showAddDestino && (
            <div
              style={{
                marginTop: '12px',
                padding: '12px',
                borderRadius: '8px',
                background: 'var(--bg-secondary, #F5F5F5)',
                border: '1px solid var(--border, #E0E0E0)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                }}
              >
                <span
                  style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary, #000000)' }}
                >
                  Selecione o novo destino:
                </span>
                <button
                  onClick={() => setShowAddDestino(false)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-secondary, #616161)',
                    cursor: 'pointer',
                    padding: '4px',
                  }}
                >
                  Fechar
                </button>
              </div>
              <PastoSelector
                selectedPastoId={null}
                excludedPastoIds={[origemId, ...Array.from(destinoIds)]}
                onSelect={handleAddDestino}
              />
            </div>
          )}

          {/* Initial selector when no destinations */}
          {destinos.length === 0 && !showAddDestino && (
            <PastoSelector
              selectedPastoId={null}
              excludedPastoIds={[origemId]}
              onSelect={handleAddDestino}
            />
          )}
        </div>
      )}

      {tipo === 'total' && destinos.length === 1 && (
        <div style={{ marginBottom: '16px' }}>
          <DestinationRow
            destino={destinos[0]}
            onRemove={onRemoveDestino}
            onQuantityChange={onQuantidadeChange}
            maxAvailable={quantidadeDisponivel}
            canRemove={false}
          />
          <div
            style={{
              marginTop: '8px',
              fontSize: '14px',
              color: 'var(--text-secondary, #616161)',
            }}
          >
            Todos os {quantidadeDisponivel} animais serão movidos para {destinos[0].pasture_destino_nome}
          </div>
        </div>
      )}

      {tipo === 'total' && destinos.length === 0 && (
        <div style={{ marginBottom: '16px' }}>
          <p
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary, #616161)',
              marginBottom: '12px',
            }}
          >
            Selecione o pasto de destino:
          </p>
          <PastoSelector
            selectedPastoId={null}
            excludedPastoIds={[origemId, ...destinos.map((d) => d.pasture_destino_id)]}
            onSelect={(pasto) => onAddDestino(pasto)}
          />
        </div>
      )}

      {!isValid && destinos.length === 0 && (
        <ValidationMessage
          tipo="erro"
          problema="Nenhum destino selecionado"
          causa="É necessário escolher pelo menos um pasto de destino."
          acao="Selecione um pasto disponível abaixo para continuar."
        />
      )}

      {displayError && (
        <ValidationMessage
          tipo="erro"
          problema={displayError}
          causa="O valor informado no pode ser aplicado."
          acao={
            displayError.includes('excede')
              ? `Insira um valor entre 1 e ${quantidadeDisponivel}.`
              : 'Insira um valor vlido maior que zero.'
          }
        />
      )}

      {error && !displayError && (
        <ValidationMessage
          tipo="erro"
          problema={error}
          causa="Ocorreu um erro ao processar os destinos."
          acao="Tente novamente."
        />
      )}
    </div>
  );
};

export default DestinationStep;
