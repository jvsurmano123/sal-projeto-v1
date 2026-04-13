import React, { useEffect, useState } from 'react';
import { PastoService } from '../../services/pastoService';
import type { Retiro } from '../../types';

interface RetiroSelectorProps {
  farmId: string;
  selectedRetiroId: string | null;
  onSelect: (retiro: Retiro) => void;
}

const RetiroSelector: React.FC<RetiroSelectorProps> = ({ farmId, selectedRetiroId, onSelect }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchRetiros() {
      try {
        setLoading(true);
        const data = await PastoService.listarRetiros(farmId);
        setRetiros(data);
      } catch (err) {
        console.error('Erro ao buscar retiros:', err);
        setError('Não foi possível carregar a lista de retiros.');
      } finally {
        setLoading(false);
      }
    }

    if (farmId) {
      fetchRetiros();
    }
  }, [farmId]);

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
        Carregando retiros...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px', color: 'var(--error, #D32F2F)', fontSize: '14px' }}>
        {error}
      </div>
    );
  }

  if (retiros.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
        Nenhum outro retiro encontrado.
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px', marginTop: '12px' }}>
      {retiros.map((retiro) => (
        <button
          key={retiro.id}
          onClick={() => onSelect(retiro)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px',
            borderRadius: '10px',
            border: `2px solid ${selectedRetiroId === retiro.id ? 'var(--accent, #2E7D32)' : 'var(--border, #E0E0E0)'}`,
            background: selectedRetiroId === retiro.id ? 'rgba(46, 125, 50, 0.05)' : 'var(--bg-primary, #FFFFFF)',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'all 0.2s ease',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '15px' }}>
              {retiro.name}
            </div>
          </div>
          {selectedRetiroId === retiro.id && (
            <div style={{ color: 'var(--accent)', fontWeight: 800 }}>✓</div>
          )}
        </button>
      ))}
    </div>
  );
};

export default RetiroSelector;
