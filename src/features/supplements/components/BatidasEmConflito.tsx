import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, PackagePlus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { assinarPendencias, listarPendencias, type ItemOutboxVisivel } from '@/lib/outbox';

/** Rota da aba de insumos do Estoque, onde ficam "Entrada de estoque" e "Ajustar saldo". */
export const ROTA_ENTRADA_ESTOQUE = '/suplementos/estoque?aba=insumos';

/** Tela única de pendências da outbox (corrigir, tentar de novo, descartar). */
export const ROTA_PENDENCIAS = '/pendencias';

interface BatidasEmConflitoProps {
  /**
   * Abre a ação de entrada de estoque. Na página de Estoque, troca para a aba
   * de insumos; sem a prop, navega para `ROTA_ENTRADA_ESTOQUE`.
   */
  onReporEstoque?: () => void;
}

/**
 * Aviso das batidas que o servidor recusou (ex.: estoque insuficiente).
 *
 * As batidas ficam na outbox, em "Pendências com problema": lá o usuário
 * corrige as quantidades, tenta de novo ou descarta. Aqui só avisamos e
 * levamos até lá (e, se faltou estoque, até a entrada de estoque).
 *
 * Não renderiza nada se não houver batida com problema.
 */
export const BatidasEmConflito: React.FC<BatidasEmConflitoProps> = ({ onReporEstoque }) => {
  const navigate = useNavigate();
  const [falhas, setFalhas] = useState<ItemOutboxVisivel[]>([]);

  const carregar = useCallback(async () => {
    try {
      const itens = await listarPendencias();
      setFalhas(itens.filter((i) => i.tipo === 'batida' && i.estado === 'falhou'));
    } catch {
      setFalhas([]);
    }
  }, []);

  useEffect(() => {
    // Primeira leitura fora do corpo do efeito (o estado muda só no retorno).
    queueMicrotask(() => { void carregar(); });
    let parar: (() => void) | undefined;
    try {
      parar = assinarPendencias(() => { void carregar(); });
    } catch {
      parar = undefined;
    }
    return () => parar?.();
  }, [carregar]);

  if (falhas.length === 0) return null;

  const faltouEstoque = falhas.some((f) => f.erro?.codigo === 'ESTOQUE_INSUFICIENTE');

  const reporEstoque = () => {
    if (onReporEstoque) onReporEstoque();
    else navigate(ROTA_ENTRADA_ESTOQUE);
  };

  return (
    <Card className="border-destructive/40 rounded-none" role="region" aria-label="Batidas não registradas">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2 text-destructive">
          <AlertTriangle size={16} aria-hidden="true" /> Batidas não registradas ({falhas.length})
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          O servidor não aceitou estas batidas e o estoque não foi alterado. Em Pendências você corrige,
          tenta de novo ou descarta.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="space-y-2">
          {falhas.map((f) => (
            <li key={f.id} className="border border-border p-3 space-y-1">
              <p className="text-sm font-bold text-foreground">{f.descricao}</p>
              {f.erro?.mensagem && <p className="text-sm text-destructive">{f.erro.mensagem}</p>}
            </li>
          ))}
        </ul>
        {faltouEstoque && (
          <p className="text-sm text-muted-foreground">
            Faltou estoque: lance a entrada do insumo (admin ou controlador) e depois toque em "Tentar de novo" em Pendências.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {faltouEstoque && (
            <Button variant="outline" size="sm" className="rounded-none gap-1.5" onClick={reporEstoque}>
              <PackagePlus size={14} aria-hidden="true" /> Entrada de estoque
            </Button>
          )}
          <Button asChild variant="outline" size="sm" className="rounded-none gap-1.5">
            <Link to={ROTA_PENDENCIAS}>
              Ver pendências <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
