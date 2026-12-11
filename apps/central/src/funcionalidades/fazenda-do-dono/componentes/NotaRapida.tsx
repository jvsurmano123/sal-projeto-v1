import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { PedidoDaNotaRapida } from '../portas.ts';

const NOTAS = [1, 2, 3, 4, 5] as const;

export type SituacaoDaNota =
  | { readonly tipo: 'parada' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'gravada'; readonly nota: number | null }
  | { readonly tipo: 'exemplo' }
  | { readonly tipo: 'falhou'; readonly texto: string };

const TEXTO_DA_FALHA: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: a nota não foi enviada. Tente de novo quando conectar.',
  sem_permissao: 'O seu papel não avalia esta fazenda.',
};

type Evento = Pick<PedidoDaNotaRapida, 'fazendaId' | 'eventoTipo' | 'eventoId'>;

const NADA = () => undefined;

export function useNotaRapida(evento: Evento, aoGravar: (nota: number | null) => void = NADA) {
  const { exemplos, gestao } = useCasosDeUso();
  const [id] = useState(() => gestao.novoId());
  const [situacao, setSituacao] = useState<SituacaoDaNota>({ tipo: 'parada' });
  const responder = (nota: number | null) => {
    setSituacao({ tipo: 'enviando' });
    void exemplos.fazenda.responderNotaRapida({ id, ...evento, nota }).then((resultado) => {
      if (!resultado.ok) {
        const texto = TEXTO_DA_FALHA[resultado.erro.codigo] ?? 'O servidor não respondeu: a nota não foi enviada.';
        setSituacao({ tipo: 'falhou', texto });
        return;
      }
      if (resultado.valor === 'exemplo') {
        setSituacao({ tipo: 'exemplo' });
        return;
      }
      setSituacao({ tipo: 'gravada', nota });
      aoGravar(nota);
    });
  };
  return { situacao, responder };
}

export function EscalaRapida(props: {
  readonly titulo: string;
  readonly ocupada: 'sim' | 'nao';
  readonly aoNotar: (nota: number) => void;
}) {
  return (
    <div role="group" aria-label={`Nota rápida de ${props.titulo}`} className="flex gap-1.5">
      {NOTAS.map((nota) => (
        <button
          key={nota}
          type="button"
          disabled={props.ocupada === 'sim'}
          aria-label={`Nota ${String(nota)} de 5 para ${props.titulo}`}
          onClick={() => {
            props.aoNotar(nota);
          }}
          className="size-11 shrink-0 border border-input bg-card text-[15px] text-foreground tabular-nums hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {nota}
        </button>
      ))}
    </div>
  );
}

export function AvisoDaNota({ situacao }: { readonly situacao: SituacaoDaNota }) {
  if (situacao.tipo === 'falhou') {
    return (
      <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
        {situacao.texto}
      </p>
    );
  }
  const texto = situacao.tipo === 'exemplo' ? 'Exemplo: a nota não foi enviada.' : '';
  return (
    <p role="status" className="text-sm leading-5 text-foreground empty:hidden">
      {texto}
    </p>
  );
}
