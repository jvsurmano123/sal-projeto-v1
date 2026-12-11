import type { CategoriaDoFechamentoDaTelaDeNutricao, DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { FaixaDeNumeros, Numero } from '../../cliente/index.ts';
import { foraDaTolerancia, totaisDoFechamento, type TotaisDoFechamento } from './calculosDoFechamento.ts';
import { decimal, inteiro, percentualComSinal, reais, variacaoEmPercentual } from './formatar.ts';
import { LinhaDoIncompleto, SeloDeIncompleto } from './MarcaDeIncompleto.tsx';

function emMil(valor: number) {
  return `R$ ${decimal(valor / 1000, 1)} mil`;
}

function SeloDeCustoEstimado() {
  return (
    <span className="rounded-[3px] bg-status-estimated-soft px-[6px] py-px text-[11px] leading-[14px] font-semibold text-status-estimated">
      custo estimado
    </span>
  );
}

function MotivoDoCustoEstimado(props: { readonly fazendaId: string }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="text-[12px] leading-4 text-status-estimated">
        Parte do custo ainda usa o preço da tabela porque o mês não tem compra lançada.
      </span>
      <Link className="text-primary hover:underline" to={enderecoDaFazenda(props.fazendaId, 'saldos')}>
        Lançar compra ›
      </Link>
    </span>
  );
}

function CartaoDoConsumo(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly totais: TotaisDoFechamento;
  readonly fazendaId: string;
}) {
  const incompleto = props.conteudo.completo === 'nao' ? ('sim' as const) : ('nao' as const);
  return (
    <Numero
      rotulo="Consumo real × alvo"
      valor={inteiro(props.totais.realGramas)}
      valorAcessorio={
        incompleto === 'sim' ? <span className="text-2xl leading-8 font-semibold text-status-warning">≈</span> : null
      }
      selo={
        incompleto === 'sim' ? (
          <SeloDeIncompleto dias={props.conteudo.lancamentosAtrasados} fazendaId={props.fazendaId} />
        ) : null
      }
      unidade={`/ ${inteiro(props.totais.alvoGramas)} g/cab/dia`}
      tom={props.conteudo.situacaoDoTotal}
      detalhe={
        <span className="flex flex-col gap-1">
          <span>{`${percentualComSinal(props.totais.variacaoPct)} · média ponderada`}</span>
          {incompleto === 'sim' ? (
            <LinhaDoIncompleto dias={props.conteudo.lancamentosAtrasados} className="lg:hidden" />
          ) : null}
        </span>
      }
    />
  );
}

function CartaoDoCusto(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly totais: TotaisDoFechamento;
  readonly fazendaId: string;
}) {
  const estimado = props.conteudo.origemDoCustoDoTotal === 'estimado';
  return (
    <Numero
      rotulo="Custo real × planejado"
      valor={reais(props.totais.custoRealCabDia, 2)}
      unidade={`/ ${reais(props.totais.custoPlanejadoCabDia, 2)} por cab/dia`}
      selo={estimado ? <SeloDeCustoEstimado /> : null}
      tom={estimado ? 'estimado' : 'neutro'}
      detalhe={
        <span className="flex flex-col gap-1">
          <span>{`${emMil(props.totais.custoRealNoMes)} × ${emMil(props.totais.custoPlanejadoNoMes)} no mês`}</span>
          {estimado ? <MotivoDoCustoEstimado fazendaId={props.fazendaId} /> : null}
        </span>
      }
    />
  );
}

function CartaoDaTolerancia(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fora: ReadonlyArray<CategoriaDoFechamentoDaTelaDeNutricao>;
}) {
  return (
    <Numero
      rotulo="Fora da tolerância"
      valor={inteiro(props.fora.length)}
      unidade={`de ${inteiro(props.conteudo.categorias.length)} categorias`}
      tom={props.fora.length > 0 ? 'danger' : 'ok'}
      detalhe={
        props.fora.length === 0
          ? 'todas dentro da tolerância'
          : props.fora
              .map(
                (categoria) =>
                  `${categoria.nome} ${percentualComSinal(variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas))}`,
              )
              .join(' · ')
      }
    />
  );
}

function CartaoDoDistribuido(props: { readonly conteudo: DadosDoFechamentoDaTelaDeNutricao }) {
  return (
    <Numero
      rotulo="Distribuído no mês"
      valor={decimal(props.conteudo.distribuidoKg / 1000, 1)}
      unidade={`t · ${inteiro(props.conteudo.sacos)} sacos`}
      detalhe={`${inteiro(props.conteudo.lancamentosAtrasados)} lançamentos chegaram atrasados · já recalculado`}
    />
  );
}

export function IndicadoresDoFechamento(props: {
  readonly conteudo: DadosDoFechamentoDaTelaDeNutricao;
  readonly fazendaId: string;
}) {
  const totais = totaisDoFechamento(props.conteudo);
  const fora = props.conteudo.categorias.filter(foraDaTolerancia);
  return (
    <FaixaDeNumeros>
      <CartaoDoConsumo conteudo={props.conteudo} totais={totais} fazendaId={props.fazendaId} />
      {props.conteudo.podeVerReais === 'sim' ? (
        <CartaoDoCusto conteudo={props.conteudo} totais={totais} fazendaId={props.fazendaId} />
      ) : null}
      <CartaoDaTolerancia conteudo={props.conteudo} fora={fora} />
      <CartaoDoDistribuido conteudo={props.conteudo} />
    </FaixaDeNumeros>
  );
}
