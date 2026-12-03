import type { DadosDaProjecaoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { TabelaDeLeitura, inteiroPtBr, type ColunaDeLeitura } from '../../cliente/index.ts';
import { reais } from './formatacao.ts';

type Linha = InsumoDaProjecaoDaTelaDeEstoque;

function colunasDosMeses(meses: readonly string[]): ColunaDeLeitura<Linha>[] {
  return meses.map((mes, indice) => ({
    id: `mes-${mes}`,
    titulo: `${mes} (kg)`,
    tipo: 'numero',
    celula: (linha) => {
      const valor = linha.necessidadeKg[indice] ?? null;
      return valor === null ? <span className="text-muted-foreground">—</span> : inteiroPtBr(valor);
    },
  }));
}

function colunas(
  conteudo: DadosDaProjecaoDaTelaDeEstoque,
  aoVerCalculo: (linha: Linha) => void,
): ColunaDeLeitura<Linha>[] {
  const preco: ColunaDeLeitura<Linha>[] =
    conteudo.podeVerReais === 'sim'
      ? [{ id: 'preco', titulo: 'Preço', tipo: 'numero', celula: (linha) => `${reais(linha.precoPorT)} / t` }]
      : [];
  return [
    { id: 'nome', titulo: 'Insumo', tipo: 'texto', celula: (linha) => linha.nome },
    {
      id: 'saldo',
      titulo: 'Saldo hoje (kg)',
      tipo: 'numero',
      celula: (linha) => inteiroPtBr(linha.saldoHojeKg),
    },
    ...colunasDosMeses(conteudo.meses),
    ...preco,
    {
      id: 'compra',
      titulo: 'Comprar',
      tipo: 'texto',
      celula: (linha) => (
        <span className="flex flex-col items-start gap-1">
          <SeloDeStatus estado={linha.compra.situacao} palavra={`Comprar até ${linha.compra.rotuloDaData}`} />
          <span className="text-xs leading-4 text-muted-foreground">{linha.compra.detalhe}</span>
        </span>
      ),
    },
    {
      id: 'calculo',
      titulo: 'Cálculo',
      tipo: 'texto',
      celula: (linha) =>
        linha.calculo === null ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <Botao
            variante="texto"
            aria-label={`Ver cálculo de ${linha.nome}`}
            onClick={() => {
              aoVerCalculo(linha);
            }}
          >
            Ver cálculo
          </Botao>
        ),
    },
  ];
}

export function TabelaDaProjecao(props: {
  readonly conteudo: DadosDaProjecaoDaTelaDeEstoque;
  readonly aoVerCalculo: (linha: Linha) => void;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Projeção de insumos"
      colunas={colunas(props.conteudo, props.aoVerCalculo)}
      linhas={props.conteudo.insumos}
      chaveDaLinha={(linha) => linha.id}
      vazio="Sem projeção: publique o PAN para calcular a necessidade de insumos."
    />
  );
}
