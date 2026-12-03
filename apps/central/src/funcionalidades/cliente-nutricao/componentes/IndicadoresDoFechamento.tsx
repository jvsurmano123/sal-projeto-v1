import type { DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { FaixaDeNumeros, Numero } from '../../cliente/index.ts';
import { foraDaTolerancia, totaisDoFechamento } from './calculosDoFechamento.ts';
import { decimal, inteiro, percentualComSinal, reais, variacaoEmPercentual } from './formatar.ts';

function emMil(valor: number) {
  return `R$ ${decimal(valor / 1000, 1)} mil`;
}

export function IndicadoresDoFechamento({ conteudo }: { readonly conteudo: DadosDoFechamentoDaTelaDeNutricao }) {
  const totais = totaisDoFechamento(conteudo);
  const fora = conteudo.categorias.filter(foraDaTolerancia);
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Consumo real × alvo"
        valor={inteiro(totais.realGramas)}
        unidade={`/ ${inteiro(totais.alvoGramas)} g/cab/dia`}
        tom={conteudo.situacaoDoTotal}
        detalhe={`${percentualComSinal(totais.variacaoPct)} · média ponderada`}
      />
      {conteudo.podeVerReais === 'sim' ? (
        <Numero
          rotulo="Custo real × planejado"
          valor={reais(totais.custoRealCabDia, 2)}
          unidade={`/ ${reais(totais.custoPlanejadoCabDia, 2)} por cab/dia`}
          detalhe={`${emMil(totais.custoRealNoMes)} × ${emMil(totais.custoPlanejadoNoMes)} no mês`}
        />
      ) : null}
      <Numero
        rotulo="Fora da tolerância"
        valor={inteiro(fora.length)}
        unidade={`de ${inteiro(conteudo.categorias.length)} categorias`}
        tom={fora.length > 0 ? 'danger' : 'ok'}
        detalhe={
          fora.length === 0
            ? 'todas dentro da tolerância'
            : fora
                .map(
                  (categoria) =>
                    `${categoria.nome} ${percentualComSinal(variacaoEmPercentual(categoria.realGramas, categoria.alvoGramas))}`,
                )
                .join(' · ')
        }
      />
      <Numero
        rotulo="Distribuído no mês"
        valor={decimal(conteudo.distribuidoKg / 1000, 1)}
        unidade={`t · ${inteiro(conteudo.sacos)} sacos`}
        detalhe={`${inteiro(conteudo.lancamentosAtrasados)} lançamentos chegaram atrasados · já recalculado`}
      />
    </FaixaDeNumeros>
  );
}
