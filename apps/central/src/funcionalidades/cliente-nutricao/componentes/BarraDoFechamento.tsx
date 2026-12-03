import type { DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';

export function BarraDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly aoRecalcular: () => void;
  readonly aoAbrirHistorico: () => void;
  readonly aoEntregar: () => void;
}) {
  const { conteudo } = props;
  return (
    <div
      role="region"
      aria-label="Documento Fechamento de consumo"
      className="flex flex-col gap-3 border border-border bg-secondary p-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4 lg:py-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-sm leading-[18px] font-semibold text-foreground">Fechamento · {conteudo.mes}</span>
        <span className="rounded-[3px] border border-border bg-card px-2 py-0.5 text-xs leading-4 font-semibold text-foreground">
          Rascunho · calculado agora
        </span>
        <span className="text-[13px] leading-4 text-muted-foreground">
          conteudo até {conteudo.dadosAte} · prazo de entrega {conteudo.prazoDeEntrega}
        </span>
      </div>
      <span className="hidden grow lg:block" />
      <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
        <Botao variante="texto" className="h-11 lg:h-10" onClick={props.aoRecalcular}>
          Recalcular
        </Botao>
        <Botao variante="texto" className="h-11 lg:h-10" onClick={props.aoAbrirHistorico}>
          Histórico de versões
        </Botao>
        <Botao className="col-span-2 h-12 justify-center lg:h-10" onClick={props.aoEntregar}>
          Entregar fechamento
        </Botao>
      </div>
    </div>
  );
}
