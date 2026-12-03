import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Cartao, inteiroPtBr, type TomDoCartao } from '../../cliente/index.ts';

function Indicador(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly tom: TomDoCartao;
  readonly children: ReactNode;
}) {
  return (
    <Cartao tom={props.tom} className="gap-1 lg:p-4">
      <span className="text-[13px] leading-[18px] font-medium text-muted-foreground">{props.rotulo}</span>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[32px] leading-[38px] font-semibold text-foreground tabular-nums">{props.valor}</span>
        <span className="text-sm leading-5 text-muted-foreground">{props.children}</span>
      </span>
    </Cartao>
  );
}

export function ResumoDasDistribuicoes(props: { readonly conteudo: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina }) {
  const { conteudo } = props;
  const faltaram = conteudo.pastosSemDistribuicao.length;
  const atendidos = conteudo.pastosNoTotal - faltaram;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Indicador rotulo="Sacos distribuídos no período" valor={inteiroPtBr(conteudo.sacosNoPeriodo)} tom="ok">
        {`sacos · total de ${inteiroPtBr(conteudo.sacosNoPeriodo * conteudo.kgPorSaco)} kg movimentados`}
      </Indicador>
      <Indicador
        rotulo="Pastos atendidos · com entrega no período"
        valor={String(atendidos)}
        tom={faltaram === 0 ? 'ok' : 'warning'}
      >
        {`de ${String(conteudo.pastosNoTotal)}`}
        {faltaram === 0 ? null : (
          <>
            {' · '}
            <TriangleAlert aria-hidden="true" className="inline size-3.5 align-text-bottom text-status-warning" />
            {` ${String(faltaram)} sem distribuição: ${conteudo.pastosSemDistribuicao.join(', ')}`}
          </>
        )}
      </Indicador>
    </div>
  );
}
