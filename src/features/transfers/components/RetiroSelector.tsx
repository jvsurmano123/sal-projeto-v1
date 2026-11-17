import React, { useEffect, useState } from 'react';
import { PastoService } from '@/services/pastoService';
import type { Retiro } from '@/types';
import { Check } from 'lucide-react';

interface RetiroSelectorProps {
  farmId: string;
  /** Usuário logado (escopo do banco local). */
  userId?: string | null;
  selectedRetiroId: string | null;
  onSelect: (retiro: Retiro) => void;
}

const RetiroSelector: React.FC<RetiroSelectorProps> = ({ farmId, userId, selectedRetiroId, onSelect }) => {
  const [retiros, setRetiros] = useState<Retiro[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchRetiros() {
      try {
        setLoading(true);
        const data = await PastoService.listarRetiros(farmId, userId ?? undefined);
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
  }, [farmId, userId]);

  if (loading) {
    return (
      <div className="p-5 text-center text-muted-foreground">
        Carregando retiros...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 text-destructive text-sm">
        {error}
      </div>
    );
  }

  if (retiros.length === 0) {
    return (
      <div className="p-5 text-center text-muted-foreground">
        Nenhum outro retiro encontrado.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 mt-3">
      {retiros.map((retiro) => {
        const isSelected = selectedRetiroId === retiro.id;
        return (
          <button
            key={retiro.id}
            type="button"
            onClick={() => onSelect(retiro)}
            className={[
              'flex items-center justify-between p-4 rounded-none border-2 cursor-pointer text-left transition-all duration-200',
              isSelected
                ? 'border-signal bg-signal text-primary-foreground shadow-[0_4px_12px_rgba(201,226,101,0.3)]'
                : 'border-border bg-card text-foreground hover:border-signal/50',
            ].join(' ')}
          >
            <div className="font-bold text-[15px]">
              {retiro.name}
            </div>
            {isSelected && (
              <Check size={18} className="font-extrabold" />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default RetiroSelector;
