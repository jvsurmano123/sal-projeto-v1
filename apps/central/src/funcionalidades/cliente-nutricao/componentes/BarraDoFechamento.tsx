import type { DadosDoFechamentoDaTelaDeNutricao, MesDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao, cn } from '@central/ui';
import type { MesDoFechamento } from '../dados/useFechamentoDoMes.ts';

const TEXTO_DA_SITUACAO: Readonly<Record<MesDoFechamentoDaTelaDeNutricao['situacao'], string>> = {
  entregue: '✓ entregue',
  rascunho: '◐ rascunho',
  em_curso: 'em curso',
};

const COR_DA_SITUACAO: Readonly<Record<MesDoFechamentoDaTelaDeNutricao['situacao'], string>> = {
  entregue: 'text-status-ok',
  rascunho: 'text-muted-foreground',
  em_curso: 'text-muted-foreground',
};

function CelulaDoMes(props: {
  readonly mes: MesDoFechamentoDaTelaDeNutricao;
  readonly selecionado: 'sim' | 'nao';
  readonly aoEscolher: (mes: MesDoFechamento) => void;
}) {
  const { mes } = props;
  const selecionado = props.selecionado === 'sim';
  const desabilitado = mes.situacao === 'em_curso';
  return (
    <button
      type="button"
      disabled={desabilitado}
      aria-current={selecionado ? 'true' : undefined}
      aria-label={`${mes.rotulo} · ${TEXTO_DA_SITUACAO[mes.situacao]}`}
      onClick={() => {
        props.aoEscolher({ ano: mes.ano, mes: mes.mes });
      }}
      className={cn(
        'flex min-w-[104px] flex-col items-start justify-center gap-0.5 border-r border-border px-2.5 text-left',
        selecionado ? 'bg-background shadow-[inset_0_-2px_0_var(--foreground)]' : 'bg-card enabled:hover:bg-secondary',
        desabilitado && 'cursor-not-allowed opacity-55',
      )}
    >
      <span
        className={cn(
          'whitespace-nowrap',
          selecionado
            ? 'text-[13px] leading-[15px] font-bold text-foreground'
            : 'text-xs leading-[14px] font-medium text-muted-foreground',
        )}
      >
        {mes.rotulo}
      </span>
      <span className={cn('text-[11px] leading-[13px] font-semibold', COR_DA_SITUACAO[mes.situacao])}>
        {TEXTO_DA_SITUACAO[mes.situacao]}
      </span>
    </button>
  );
}

function FitaDeMeses(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly aoEscolherMes: (mes: MesDoFechamento) => void;
}) {
  const meses = props.conteudo.meses;
  const [anterior, seguinte] = [meses[0], meses[meses.length - 1]];
  return (
    <div role="group" aria-label="Mês do fechamento" className="flex h-10 border border-border bg-card">
      <button
        type="button"
        aria-label="Mês anterior"
        disabled={anterior === undefined || anterior.situacao === 'em_curso'}
        onClick={() => {
          if (anterior !== undefined) props.aoEscolherMes({ ano: anterior.ano, mes: anterior.mes });
        }}
        className="flex w-8 items-center justify-center border-r border-border text-[16px] leading-[18px] text-foreground enabled:hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-55"
      >
        ‹
      </button>
      {meses.map((mes) => (
        <CelulaDoMes
          key={`${String(mes.ano)}-${String(mes.mes)}`}
          mes={mes}
          selecionado={
            mes.ano === props.conteudo.mesDoFechamento.ano && mes.mes === props.conteudo.mesDoFechamento.mes
              ? 'sim'
              : 'nao'
          }
          aoEscolher={props.aoEscolherMes}
        />
      ))}
      <button
        type="button"
        aria-label="Próximo mês"
        disabled={seguinte === undefined || seguinte.situacao === 'em_curso'}
        onClick={() => {
          if (seguinte !== undefined) props.aoEscolherMes({ ano: seguinte.ano, mes: seguinte.mes });
        }}
        className="flex w-8 items-center justify-center text-[16px] leading-[18px] text-foreground enabled:hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-55"
      >
        ›
      </button>
    </div>
  );
}

export function BarraDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly gravando: 'sim' | 'nao';
  readonly aoRecalcular: () => void;
  readonly aoEscolherMes: (mes: MesDoFechamento) => void;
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
          {conteudo.completo === 'sim' ? 'Rascunho · completo' : 'Rascunho · incompleto'}
        </span>
        <span className="text-[13px] leading-4 text-muted-foreground">
          dados até {conteudo.dadosAte} · prazo de entrega {conteudo.prazoDeEntrega}
        </span>
      </div>
      <FitaDeMeses conteudo={conteudo} aoEscolherMes={props.aoEscolherMes} />
      <span className="hidden grow lg:block" />
      <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
        <Botao variante="texto" className="h-11 lg:h-10" onClick={props.aoRecalcular}>
          Recalcular
        </Botao>
        <Botao variante="texto" className="h-11 lg:h-10" onClick={props.aoAbrirHistorico}>
          Histórico de versões
        </Botao>
        <Botao
          className="col-span-2 h-12 justify-center lg:h-10"
          carregando={props.gravando === 'sim'}
          textoCarregando="Publicando"
          onClick={props.aoEntregar}
        >
          Entregar fechamento
        </Botao>
      </div>
    </div>
  );
}
