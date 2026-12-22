import { Botao } from '@central/ui';
import type { ReactNode } from 'react';
import type { ErroDaLeitura, SituacaoDaLeitura } from '../dados/useLeitura.ts';
import { Indisponivel } from './Indisponivel.tsx';

function Espera({ rotulo }: { readonly rotulo: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{rotulo}</span>
      {['h-24', 'h-40', 'h-40'].map((altura, posicao) => (
        <span
          key={`${altura}-${String(posicao)}`}
          aria-hidden="true"
          className={`${altura} animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}

const TEXTO_DO_ERRO: Readonly<Record<string, { readonly titulo: string; readonly texto: string }>> = {
  sem_conexao: { titulo: 'Sem sinal', texto: 'Esta tela precisa de internet. Confira a conexão e tente de novo.' },
  sem_permissao: { titulo: 'Sem permissão', texto: 'O seu papel não abre estes dados.' },
  visita_ilegivel: {
    titulo: 'Esta visita não abriu',
    texto: 'Os dados dela têm um formato que a tela não entende. Nada foi perdido. Avise o suporte.',
  },
};

export function AvisoDeFalha({ erro, aoTentar }: { readonly erro: ErroDaLeitura; readonly aoTentar: () => void }) {
  if (erro.codigo === 'indisponivel') {
    return <Indisponivel motivo={erro.motivo ?? 'Esta leitura ainda não vem do banco.'} />;
  }
  const { titulo, texto } = TEXTO_DO_ERRO[erro.codigo] ?? {
    titulo: 'O servidor não respondeu',
    texto: 'Nada foi perdido. Tente de novo em alguns minutos.',
  };
  const neutro = erro.codigo === 'sem_conexao';
  return (
    <div className="flex max-w-[560px] flex-col items-start gap-4">
      <div
        role="alert"
        className={`flex flex-col gap-0.5 self-stretch border-l-3 p-3 ${neutro ? 'border-status-offline bg-status-offline-soft' : 'border-destructive bg-status-danger-soft'}`}
      >
        <p className="text-sm font-semibold text-foreground">{titulo}</p>
        <p className="text-[13px] leading-[18px] text-foreground">{texto}</p>
      </div>
      <Botao variante="secundario" onClick={aoTentar}>
        Tentar de novo
      </Botao>
    </div>
  );
}

export function ConteudoDaLeitura<T>(props: {
  readonly leitura: { readonly situacao: SituacaoDaLeitura<T>; readonly atualizar: () => void };
  readonly rotulo: string;
  readonly children: (valor: T) => ReactNode;
}) {
  const { situacao, atualizar } = props.leitura;
  if (situacao.tipo === 'carregando') return <Espera rotulo={props.rotulo} />;
  if (situacao.tipo === 'falhou') return <AvisoDeFalha erro={situacao.erro} aoTentar={atualizar} />;
  return props.children(situacao.valor);
}
