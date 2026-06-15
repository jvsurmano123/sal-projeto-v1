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
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--muted-foreground)' }}>
        Carregando retiros...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px', color: 'var(--destructive)', fontSize: '14px' }}>
        {error}
      </div>
    );
  }

  if (retiros.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--muted-foreground)' }}>
        Nenhum outro retiro encontrado.
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px', marginTop: '12px' }}>
      {retiros.map((retiro) => {
        const isSelected = selectedRetiroId === retiro.id;
        return (
          <button
            key={retiro.id}
            onClick={() => onSelect(retiro)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px',
              borderRadius: '12px',
              border: `2px solid ${isSelected ? 'var(--primary-neon, #76ab3d)' : 'var(--border, #404040)'}`,
              background: isSelected ? 'var(--primary-neon, #76ab3d)' : 'var(--card-bg, #1E1E1E)',
              color: isSelected ? '#FFFFFF' : 'var(--text-primary, #FFFFFF)',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease',
              boxShadow: isSelected ? '0 4px 12px rgba(118, 171, 61, 0.3)' : 'none',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '15px' }}>
                {retiro.name}
              </div>
            </div>
            {isSelected && (
              <div style={{ fontWeight: 800, fontSize: '18px' }}>✓</div>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default RetiroSelector;