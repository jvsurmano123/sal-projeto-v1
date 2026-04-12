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
          setPastos(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Erro ao carregar pastos');
          setLoading(false);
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
          placeholder="Buscar pasto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar pasto por nome"
          style={{
            width: '100%',
            paddingLeft: '40px',
            paddingRight: '12px',
            height: '48px',
            borderRadius: '8px',
            border: '1px solid var(--border, #E0E0E0)',
            fontSize: '16px',
            background: 'var(--bg-primary, #FFFFFF)',
            color: 'var(--text-primary, #000000)',
          }}
        />
      </div>

      {filtered.length === 0 ? (
        <p
          style={{
            textAlign: 'center',
            color: 'var(--text-muted, #9E9E9E)',
            padding: '32px 0',
          }}
        >
          Nenhum pasto disponvel encontrado
        </p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: '12px',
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
