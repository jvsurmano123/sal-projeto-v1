import React, { useState, useMemo, useEffect } from 'react';
import type { PastureDisponivel } from '../../types';
import { PastoService } from '../../services/pastoService';
import PastoCard from './PastoCard';
import { Search } from 'lucide-react';

interface PastoSelectorProps {
  selectedPastoId?: string | null;
  excludedPastoIds?: string[];
  onSelect: (pasto: PastureDisponivel) => void;
  onlyWithLote?: boolean;
  retiroId?: string | null;
  farmId?: string | null;
}

const PastoSelector: React.FC<PastoSelectorProps> = ({
  selectedPastoId,
  excludedPastoIds = [],
  onSelect,
  onlyWithLote = false,
  retiroId = null,
  farmId = null,
}) => {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pastos, setPastos] = useState<PastureDisponivel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    PastoService.listarDisponiveis(farmId || undefined)
      .then((data) => {
        if (!cancelled) {
          const uniquePastos = Array.from(
            new Map(data.map(p => [p.id, p])).values()
          );
          setPastos(uniquePastos);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          PastoService.listarDisponiveisOffline(farmId || undefined)
            .then((cachedData) => {
              if (!cancelled && cachedData.length > 0) {
                const uniquePastos = Array.from(
                  new Map(cachedData.map(p => [p.id, p])).values()
                );
                setPastos(uniquePastos);
                setError('Usando dados salvos (offline)');
              } else {
                setError('Sem conexão e sem dados salvos');
              }
              setLoading(false);
            })
            .catch(() => {
              if (!cancelled) {
                setError('Erro ao carregar pastos');
                setLoading(false);
              }
            });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [farmId]);

  const filtered = useMemo(() => {
    let result = pastos;

    if (excludedPastoIds.length > 0) {
      result = result.filter((p) => !excludedPastoIds.includes(p.id));
    }

    if (retiroId) {
      result = result.filter((p) => p.retiro_id === retiroId);
    }

    if (onlyWithLote) {
      result = result.filter((p) => !!p.lote_id);
    }

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter((p) => p.nome.toLowerCase().includes(q));
    }

    return result;
  }, [pastos, excludedPastoIds, retiroId, onlyWithLote, debouncedSearch]);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex items-center">
        <Search size={18} className="absolute left-4 text-muted-foreground opacity-60" />
        <input
          type="text"
          placeholder="Buscar pasto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-12 pl-11 pr-4 bg-background dark:bg-white/[0.05] border border rounded-xl text-[0.95rem] text-primary-foreground transition-all duration-200 focus:outline-none focus:border-signal focus:shadow-[0_0_0_4px_rgba(118,171,61,0.1)]"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-[100px] bg-border/20 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-3 bg-destructive/10 text-destructive rounded-[10px] text-center text-[0.85rem] font-semibold">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-8 px-4 text-muted-foreground">
          <div className="text-2xl mb-2">🌱</div>
          <p>Nenhum pasto disponível</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
          {filtered.map((pasto) => (
            <PastoCard
              key={pasto.id}
              pasto={pasto}
              onSelect={onSelect}
              selected={pasto.id === selectedPastoId}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PastoSelector;
