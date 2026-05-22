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

  // Debounce search (T063)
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
          // Deduplicate by ID to prevent duplicate key warnings
          const uniquePastos = Array.from(
            new Map(data.map(p => [p.id, p])).values()
          );
          setPastos(uniquePastos);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          // Tentar carregar do cache offline em caso de erro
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
    <div className="pasto-selector-modern">
      <div className="search-wrapper-modern">
        <Search size={18} className="search-icon-modern" />
        <input
          type="text"
          placeholder="Buscar pasto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input-modern"
        />
      </div>

      {loading ? (
        <div className="loading-grid-modern">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton-pasto-card" />
          ))}
        </div>
      ) : error ? (
        <div className="error-badge-modern">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state-selector">
          <div className="empty-icon">🌱</div>
          <p>Nenhum pasto disponível</p>
        </div>
      ) : (
        <div className="pastos-grid-modern">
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

      <style dangerouslySetInnerHTML={{ __html: `
        .pasto-selector-modern {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .search-wrapper-modern {
          position: relative;
          display: flex;
          align-items: center;
        }

        .search-icon-modern {
          position: absolute;
          left: 16px;
          color: var(--text-secondary);
          opacity: 0.6;
        }

        .search-input-modern {
          width: 100%;
          height: 48px;
          padding: 0 16px 0 44px;
          background: var(--white);
          border: 1px solid var(--glass-border);
          border-radius: 12px;
          font-size: 0.95rem;
          color: var(--text-primary);
          transition: all 0.2s ease;
        }

        [data-theme="dark"] .search-input-modern {
          background: rgba(255,255,255,0.05);
        }

        .search-input-modern:focus {
          outline: none;
          border-color: var(--primary-neon);
          box-shadow: 0 0 0 4px rgba(118, 171, 61, 0.1);
        }

        .pastos-grid-modern {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 12px;
          max-height: 300px;
          overflow-y: auto;
          padding-right: 4px;
        }

        .pastos-grid-modern::-webkit-scrollbar {
          width: 4px;
        }

        .pastos-grid-modern::-webkit-scrollbar-thumb {
          background: var(--glass-border);
          border-radius: 4px;
        }

        .loading-grid-modern {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 12px;
        }

        .skeleton-pasto-card {
          height: 100px;
          background: var(--glass-border);
          border-radius: 12px;
          animation: pulse 1.5s ease-in-out infinite;
        }

        .error-badge-modern {
          padding: 12px;
          background: rgba(255, 71, 87, 0.1);
          color: #ff4757;
          border-radius: 10px;
          text-align: center;
          font-size: 0.85rem;
          font-weight: 600;
        }

        .empty-state-selector {
          text-align: center;
          padding: 32px 16px;
          color: var(--text-secondary);
        }

        .empty-icon {
          font-size: 2rem;
          margin-bottom: 8px;
        }

        @keyframes pulse {
          0% { opacity: 0.6; }
          50% { opacity: 0.3; }
          100% { opacity: 0.6; }
        }
      `}} />
    </div>
  );
};

export default PastoSelector;
