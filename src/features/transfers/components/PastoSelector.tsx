import { aparelhoSemDados } from '@/lib/semDadosDoCampo';
import React, { useState, useMemo, useEffect } from 'react';
import type { PastureDisponivel } from '@/types';
import { PastoService } from '@/services/pastoService';
import PastoCard from './PastoCard';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { escopoDe } from '@/lib/bancoLocal';
import { usePacoteDeCampo } from '@/hooks/usePacoteDeCampo';
import { useConectado } from '@/features/field/hooks/useDadosDoAparelho';
import { SemDadosDoCampo } from '@/components/SemDadosDoCampo';

interface PastoSelectorProps {
  selectedPastoId?: string | null;
  excludedPastoIds?: string[];
  onSelect: (pasto: PastureDisponivel) => void;
  onlyWithLote?: boolean;
  retiroId?: string | null;
  farmId?: string | null;
  /** Usuário logado: com a fazenda, forma o escopo do banco local. */
  userId?: string | null;
}

const PastoSelector: React.FC<PastoSelectorProps> = ({
  selectedPastoId,
  excludedPastoIds = [],
  onSelect,
  onlyWithLote = false,
  retiroId = null,
  farmId = null,
  userId = null,
}) => {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pastos, setPastos] = useState<PastureDisponivel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Pastos vêm do banco local; relê quando chega pacote novo.
  const escopo = farmId && userId ? escopoDe(farmId, userId) : null;
  const { meta, carregandoMeta, atualizando } = usePacoteDeCampo(farmId && userId ? { id: userId, farm_id: farmId } : null);
  const versaoDoPacote = meta?.ultimoPacoteEm ?? 0;
  const online = useConectado();
  const semDadosLocais = aparelhoSemDados({ temEscopo: !!escopo, carregandoMeta, meta, online, atualizando });

  // Recarrega ao trocar de fazenda/usuário: reseta o estado durante o render (padrão do React),
  // em vez de chamar setState dentro do effect.
  const chaveEscopo = `${farmId ?? ''}|${userId ?? ''}`;
  const [escopoCarregado, setEscopoCarregado] = useState(chaveEscopo);
  if (escopoCarregado !== chaveEscopo) {
    setEscopoCarregado(chaveEscopo);
    setLoading(true);
    setError(null);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    PastoService.listarDisponiveis(farmId || undefined, userId || undefined)
      .then((data) => {
        if (!cancelled) {
          const uniquePastos = Array.from(
            new Map(data.map(p => [p.id, p])).values()
          );
          setPastos(uniquePastos);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          console.error('Erro ao carregar pastos:', err);
          setError('Erro ao carregar pastos');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [farmId, userId, versaoDoPacote]);

  const filtered = useMemo(() => {
    let result = pastos;

    if (excludedPastoIds.length > 0) {
      result = result.filter((p) => !excludedPastoIds.includes(p.id));
    }

    if (retiroId) {
      result = result.filter((p) => p.retiro_id === retiroId);
    }

    if (onlyWithLote) {
      // Origem: precisa de lote ativo com animais (lote zerado não tem o que transferir).
      result = result.filter((p) => !!p.lote_id && (p.lote_quantidade ?? 0) > 0);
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
        <Search size={18} className="absolute left-3 text-muted-foreground opacity-60 z-10" />
        <Input
          type="text"
          placeholder="Buscar pasto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-12 pl-10 pr-4 bg-card border-border rounded-none text-[0.95rem] text-foreground placeholder:text-muted-foreground focus:border-signal focus:ring-1 focus:ring-signal/20"
        />
      </div>

      {semDadosLocais && pastos.length === 0 && !loading ? (
        <SemDadosDoCampo />
      ) : loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-[100px] bg-muted rounded-none animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-3 bg-destructive/10 text-destructive rounded-none text-center text-[0.85rem] font-semibold">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-8 px-4 text-muted-foreground">
          <div className="text-2xl mb-2">🌱</div>
          <p>Nenhum pasto disponível</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 max-sm:max-h-none max-h-[400px] overflow-y-auto pr-1 scrollbar-thin">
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
