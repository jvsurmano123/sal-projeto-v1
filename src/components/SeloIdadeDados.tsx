/**
 * Selo "Dados de X atrás": mostra a idade do último pacote de campo deste
 * aparelho. Use no topo das telas que leem do banco local.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import type { Escopo } from '@/lib/bancoLocal';
import { useMetaPacote } from '@/hooks/useBancoLocal';
import { assinarEstadoDaAtualizacao, estadoDaAtualizacao } from '@/lib/pacoteDeCampo';
import { IDADE_DADOS_VELHOS_MS, textoIdadeDados } from '@/lib/idadeDados';

/** Atualiza o texto a cada minuto. */
function useAgora(intervaloMs = 60_000): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return agora;
}

export function SeloIdadeDados({ escopo, className }: { escopo: Escopo | null; className?: string }) {
  const { meta, carregando } = useMetaPacote(escopo);
  const agora = useAgora();
  const estado = useSyncExternalStore(
    assinarEstadoDaAtualizacao,
    () => estadoDaAtualizacao(escopo),
    () => estadoDaAtualizacao(escopo),
  );
  const resultado = estado.ultimoResultado;
  const pacoteRecusado = resultado !== null && !resultado.ok && resultado.motivo === 'pacote-suspeito';
  if (!escopo || carregando) return null;

  if (!meta) {
    return (
      <span
        role="status"
        className={cn(
          'inline-flex items-center rounded-[3px] border border-destructive px-2 py-0.5 font-body text-xs text-destructive',
          className,
        )}
      >
        Sem dados do campo neste aparelho
      </span>
    );
  }

  const velho = agora - meta.ultimoPacoteEm > IDADE_DADOS_VELHOS_MS;
  return (
    <span
      role="status"
      title={new Date(meta.ultimoPacoteEm).toLocaleString('pt-BR')}
      className={cn(
        'inline-flex items-center rounded-[3px] border px-2 py-0.5 font-body text-xs',
        velho ? 'border-accent text-foreground' : 'border-border text-muted-foreground',
        className,
      )}
    >
      {textoIdadeDados(meta.ultimoPacoteEm, agora)}
      {pacoteRecusado && (
        <span className="ml-2 text-destructive">{resultado.erro}</span>
      )}
    </span>
  );
}
