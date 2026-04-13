import React, { useState } from 'react';
import type { PastureDisponivel, TransferenciaDestino } from '../../../types';
import PastoSelector from '../PastoSelector';
import DestinationRow from '../DestinationRow';
import ValidationMessage from '../../../components/common/ValidationMessage';
import { validarDestinos } from '../../../utils/validation';
import RetiroSelector from '../RetiroSelector';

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
  onRetiroChange: (retiroId: string | null, retiroNome: string) => void;
  onQuantidadeTotalChange: (quantidade: number) => void;
  retiroDestinoId: string | null;
  retiroDestinoNome: string;
  farmId: string;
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
  onRetiroChange,
  onQuantidadeTotalChange,
  retiroDestinoId,
  retiroDestinoNome,
  farmId,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showAddDestino, setShowAddDestino] = useState(false);

  const somaQuantidades = destinos.reduce((s, d) => s + d.quantidade, 0);
  const destinoIds = new Set(destinos.map((d) => d.pasture_destino_id));

  const handleTipoChange = (novoTipo: 'total' | 'parcial') => {
    onTipoChange(novoTipo);
    setValidationError(null);
    setShowAddDestino(false);
    // If we're changing type and are in retreat mode, ensure quantity is correct
    if (retiroDestinoId) {
       onQuantidadeTotalChange(novoTipo === 'total' ? quantidadeDisponivel : 0);
    }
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

  const handleRetiroSelect = (retiro: any) => {
    onRetiroChange(retiro.id, retiro.name);
    if (tipo === 'total') {
      onQuantidadeTotalChange(quantidadeDisponivel);
    }
    setValidationError(null);
  };

  const clearRetiroSelection = () => {
    onRetiroChange(null, '');
  };

  const radioCardStyle = (isActive: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '18px',
    borderRadius: '12px',
    border: `2px solid ${isActive ? 'var(--primary-neon, #76ab3d)' : 'var(--border, #404040)'}`,
    background: isActive ? 'var(--card-bg, #1E1E1E)' : 'transparent',
    color: isActive ? 'var(--primary-neon, #76ab3d)' : 'var(--text-primary, #FFFFFF)',
    cursor: 'pointer',
    minHeight: '64px',
    transition: 'all 0.2s ease',
    boxShadow: isActive ? '0 2px 8px rgba(118, 171, 61, 0.15)' : 'none',
  });

  return (
    <div>
      <h3
        style={{
          margin: '0 0 6px 0',
          fontSize: '22px',
          fontWeight: 800,
          color: 'var(--text-primary, #FFFFFF)',
          lineHeight: 1.2,
        }}
      >
        Para onde vai o gado?
      </h3>
      <p
        style={{
          margin: '0 0 20px 0',
          fontSize: '15px',
          color: 'var(--text-secondary, #A0A0A0)',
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
          style={radioCardStyle(tipo === 'total')}
        >
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'total'}
            onChange={() => handleTipoChange('total')}
            style={{ width: '22px', height: '22px', flexShrink: 0, accentColor: 'var(--primary-neon, #76ab3d)' }}
          />
          <div>
            <div className="tipo-radio-title" style={{ fontWeight: 700, fontSize: '15px' }}>
              Transferir tudo
            </div>
            <div className="tipo-radio-desc" style={{ fontSize: '13px', marginTop: '4px', opacity: 0.8 }}>
              Mover todos os {quantidadeDisponivel} animais para um único pasto
            </div>
          </div>
        </label>

        <label
          className="tipo-radio-card"
          style={radioCardStyle(tipo === 'parcial')}
        >
          <input
            type="radio"
            name="tipo-transferencia"
            checked={tipo === 'parcial'}
            onChange={() => handleTipoChange('parcial')}
            style={{ width: '22px', height: '22px', flexShrink: 0, accentColor: 'var(--primary-neon, #76ab3d)' }}
          />
          <div>
            <div className="tipo-radio-title" style={{ fontWeight: 700, fontSize: '15px' }}>
              Dividir o lote
            </div>
            <div className="tipo-radio-desc" style={{ fontSize: '13px', marginTop: '4px', opacity: 0.8 }}>
              Distribuir os animais entre vários pastos
            </div>
          </div>
        </label>

        <label
          className="tipo-radio-card"
          style={radioCardStyle(!!retiroDestinoId)}
        >
          <input
            type="radio"
            name="tipo-transferencia"
            checked={!!retiroDestinoId}
            onChange={() => {}}
            onClick={() => {}}
            style={{ width: '22px', height: '22px', flexShrink: 0, opacity: 0, position: 'absolute' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', width: '100%' }} onClick={() => {
             if (retiroDestinoId) {
                clearRetiroSelection();
             }
          }}>
             <div style={{ 
                width: '22px', 
                height: '22px', 
                borderRadius: '50%', 
                border: `2px solid ${retiroDestinoId ? 'var(--primary-neon, #76ab3d)' : 'var(--border, #404040)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
             }}>
                {retiroDestinoId && <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--primary-neon, #76ab3d)' }} />}
             </div>
             <div>
               <div className="tipo-radio-title" style={{ fontWeight: 700, fontSize: '15px' }}>
                 Transferir para outro Retiro
               </div>
               <div className="tipo-radio-desc" style={{ fontSize: '13px', marginTop: '4px', opacity: 0.8 }}>
                 O gado irá para outra localidade e o capataz destino deverá aprovar e alocar nos pastos.
               </div>
             </div>
          </div>
        </label>
      </div>

      {/* Visual counter for allocated */}
      {tipo === 'parcial' && destinos.length > 0 && (
        <div className="allocation-counter" style={{ padding: '12px', borderRadius: '8px', background: 'var(--card-bg)', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="allocation-counter-label" style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            Distribuídos
          </span>
          <span
            className={`allocation-counter-value ${somaQuantidades > quantidadeDisponivel ? 'allocation-counter-value-error' : ''}`}
            style={{ fontWeight: 700, fontSize: '16px', color: somaQuantidades > quantidadeDisponivel ? 'var(--error, #D32F2F)' : 'var(--primary-neon, #76ab3d)' }}
          >
            {somaQuantidades}/{quantidadeDisponivel}
          </span>
        </div>
      )}

      {/* Retreat selection content */}
      {retiroDestinoId && (
        <div style={{ marginBottom: '24px', padding: '16px', borderRadius: '12px', background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Retiro Destino: {retiroDestinoNome}</span>
                <button onClick={clearRetiroSelection} style={{ background: 'none', border: 'none', color: 'var(--primary-neon, #76ab3d)', fontWeight: 600, cursor: 'pointer' }}>Trocar</button>
            </div>
            
            {tipo === 'parcial' && (
                <div style={{ marginTop: '16px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>Quantidade a transferir:</label>
                    <input 
                        type="number"
                        min="1"
                        max={quantidadeDisponivel}
                        onChange={(e) => onQuantidadeTotalChange(parseInt(e.target.value) || 0)}
                        style={{
                            width: '100%',
                            padding: '12px',
                            borderRadius: '8px',
                            border: '1px solid var(--border)',
                           background: 'var(--bg-input, #2A2A2A)',
                            color: 'var(--text-primary)',
                            fontSize: '16px'
                        }}
                        placeholder={`Máx: ${quantidadeDisponivel}`}
                    />
                </div>
            )}
            
            {tipo === 'total' && (
                <div style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                    Serão transferidos todos os {quantidadeDisponivel} animais para o {retiroDestinoNome}.
                </div>
            )}
        </div>
      )}

      {/* Retreat selector if requested but not selected */}
      {!retiroDestinoId && !destinos.length && tipo !== 'total' && tipo !== 'parcial' && (
          <RetiroSelector 
            farmId={farmId}
            selectedRetiroId={retiroDestinoId}
            onSelect={handleRetiroSelect}
          />
      )}
      
      {/* Logic to show retreat selector if user clicks the retreat card but none selected */}
      {!retiroDestinoId && (tipo === 'total' || tipo === 'parcial') && (
         <div style={{ marginTop: '0' }}>
            {/* We keep the original pasture selector for same-retreat transfers */}
         </div>
      )}

      {tipo === 'parcial' && (
        <div style={{ marginBottom: '16px' }}>
          <p
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary, #A0A0A0)',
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
                border: '2px dashed var(--border, #404040)',
                background: 'transparent',
                color: 'var(--primary-neon, #76ab3d)',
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
                background: 'var(--card-bg, #1E1E1E)',
                border: '1px solid var(--border, #404040)',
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
                  style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary, #FFFFFF)' }}
                >
                  Selecione o novo destino:
                </span>
                <button
                  onClick={() => setShowAddDestino(false)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-secondary, #A0A0A0)',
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
              color: 'var(--text-secondary, #A0A0A0)',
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
              color: 'var(--text-secondary, #A0A0A0)',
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

      {/* Retiro Selector when no retreat selected but we want one */}
      <div style={{ marginBottom: '20px' }}>
         {!retiroDestinoId && destinos.length === 0 && (
             <div style={{ marginTop: '12px' }}>
                <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
                    <div 
                        style={{ 
                            flex: 1, 
                            padding: '10px', 
                            borderRadius: '8px', 
                            border: '1px solid var(--border)',
                            background: 'transparent',
                            fontWeight: 600,
                            fontSize: '13px',
                            textAlign: 'center',
                            color: 'var(--text-secondary)'
                        }}
                    >
                        - ou selecione outro Retiro -
                    </div>
                </div>
                
                <RetiroSelector 
                    farmId={farmId}
                    selectedRetiroId={retiroDestinoId}
                    onSelect={handleRetiroSelect}
                />
             </div>
         )}
      </div>

      {!isValid && destinos.length === 0 && !retiroDestinoId && (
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