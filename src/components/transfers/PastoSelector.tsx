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
}

const PastoSelector: React.FC<PastoSelectorProps> = ({
  selectedPastoId,
  excludedPastoIds = [],
  onSelect,
  onlyWithLote = false,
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

    PastoService.listarDisponiveis()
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
          PastoService.listarDisponiveisOffline()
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
  }, []);

  const filtered = useMemo(() => {
    let result = pastos;

    if (excludedPastoIds.length > 0) {
      result = result.filter((p) => !excludedPastoIds.includes(p.id));
    }

    if (onlyWithLote) {
      result = result.filter((p) => !!p.lote_id);
    }

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter((p) => p.nome.toLowerCase().includes(q));
    }

    return result;
  }, [pastos, excludedPastoIds, onlyWithLote, debouncedSearch]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              height: '100px',
              borderRadius: '12px',
              background: 'var(--bg-secondary, #F5F5F5)',
              animation: 'pulse 1.5s ease-in-out infinite',
            }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: '16px',
          borderRadius: '8px',
          background: 'var(--error, #C62828)',
          color: 'white',
          textAlign: 'center',
        }}
      >
        {error}
      </div>
    );
  }

  return (
    <div>
      <div style={{ position: 'relative', marginBottom: '16px' }}>
        <Search
          size={20}
          style={{
            position: 'absolute',
            left: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted, #9E9E9E)',
          }}
        />
        <input
          type="text"
          placeholder="Qual pasto?"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar pasto por nome"
          style={{
            width: '100%',
            paddingLeft: '44px',
            paddingRight: '14px',
            height: '52px',
            borderRadius: '12px',
            border: '2px solid var(--border, #E0E0E0)',
            fontSize: '17px',
            background: 'var(--bg-primary, #FFFFFF)',
            color: 'var(--text-primary, #000000)',
          }}
        />
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '40px 16px',
            color: 'var(--text-muted, #9E9E9E)',
          }}
        >
          <div style={{ fontSize: '48px', marginBottom: '12px' }} aria-hidden="true">
            🐄
          </div>
          <p style={{ margin: 0, fontSize: '16px' }}>
            Nenhum pasto encontrado por aqui.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: '14px',
          }}
        >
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
