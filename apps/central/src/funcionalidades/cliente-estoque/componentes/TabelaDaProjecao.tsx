import type { DadosDaProjecaoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Link, useParams } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { inteiroPtBr } from '../../cliente/index.ts';
import { milReais } from './formatacao.ts';
import { TextoDeStatus } from './TextoDeStatus.tsx';
import { compraComData, desembolsoDoMes } from './totaisDaProjecao.ts';

type Linha = InsumoDaProjecaoDaTelaDeEstoque;

const CABECALHO = 'px-3 py-2.5 text-xs leading-4 font-semibold whitespace-nowrap text-muted-foreground';
const CELULA = 'px-3 py-2 align-middle text-sm leading-5 tabular-nums';

function CelulaDoMes(props: {
  readonly linha: Linha;
  readonly mes: string;
  readonly indice: number;
  readonly aoVerCalculo: (linha: Linha) => void;
}) {
  const valor = props.linha.necessidadeKg[props.indice] ?? null;
  if (valor === null) return <>—</>;
  if (props.linha.calculo?.mes !== props.mes) return <>{inteiroPtBr(valor)}</>;
  return (
    <Botao
      variante="texto"
      className="h-6"
      aria-label={`Ver cálculo de ${props.linha.nome}`}
      onClick={() => {
        props.aoVerCalculo(props.linha);
      }}
    >
      {inteiroPtBr(valor)}
    </Botao>
  );
}

function SemPlano() {
  const { fazendaId = '' } = useParams();
  return (
    <div className="flex flex-wrap items-center gap-3 border border-border bg-card p-4 text-sm leading-5">
      <p className="text-muted-foreground">Sem plano: publique o PAN para calcular a necessidade de insumos.</p>
      <Link to={enderecoDaFazenda(fazendaId, 'pan')} className="font-medium text-primary hover:underline">
        Abrir PAN
      </Link>
    </div>
  );
}

function CompraDaLinha({ compra }: { readonly compra: Linha['compra'] }) {
  if (compraComData(compra)) {
    return <TextoDeStatus situacao={compra.situacao}>{`${compra.rotuloDaData} · ${compra.detalhe}`}</TextoDeStatus>;
  }
  if (compra.situacao === 'sem_furo') return <TextoDeStatus situacao="ok">{compra.detalhe}</TextoDeStatus>;
  return <span className="text-[13px] leading-4 font-semibold text-muted-foreground">{compra.detalhe}</span>;
}

function LinhaDaProjecao(props: {
  readonly conteudo: DadosDaProjecaoDaTelaDeEstoque;
  readonly linha: Linha;
  readonly aoVerCalculo: (linha: Linha) => void;
}) {
  const { linha, conteudo } = props;
  return (
    <tr className="border-t border-border hover:bg-secondary">
      <th scope="row" className={`${CELULA} font-normal whitespace-nowrap`}>
        {linha.nome}
      </th>
      {conteudo.meses.map((mes, indice) => (
        <td key={mes} className={`${CELULA} text-right`}>
          <CelulaDoMes linha={linha} mes={mes} indice={indice} aoVerCalculo={props.aoVerCalculo} />
        </td>
      ))}
      <td className={`${CELULA} text-right text-muted-foreground`}>
        {linha.saldoHojeKg === null ? 'não contado' : inteiroPtBr(linha.saldoHojeKg)}
      </td>
      <td className={`${CELULA} pl-6`}>
        <CompraDaLinha compra={linha.compra} />
      </td>
    </tr>
  );
}

function RodapeDaProjecao({ conteudo }: { readonly conteudo: DadosDaProjecaoDaTelaDeEstoque }) {
  return (
    <tfoot>
      <tr className="border-t-2 border-foreground">
        <th scope="row" className={`${CELULA} font-semibold whitespace-nowrap`}>
          Desembolso (R$)
        </th>
        {conteudo.meses.map((mes, indice) => {
          const valor = desembolsoDoMes(conteudo.insumos, indice);
          return (
            <td key={mes} className={`${CELULA} text-right font-semibold`}>
              {valor === null ? '—' : milReais(valor)}
            </td>
          );
        })}
        <td />
        <td className={`${CELULA} pl-6 text-[13px] text-muted-foreground`}>pelos preços da tabela do cliente</td>
      </tr>
    </tfoot>
  );
}

export function TabelaDaProjecao(props: {
  readonly conteudo: DadosDaProjecaoDaTelaDeEstoque;
  readonly aoVerCalculo: (linha: Linha) => void;
}) {
  const { conteudo } = props;
  if (conteudo.insumos.length === 0) return <SemPlano />;
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Projeção de insumos" className="w-full border-collapse text-left">
        <thead className="bg-secondary">
          <tr>
            <th scope="col" className={CABECALHO}>
              Insumo (kg)
            </th>
            {conteudo.meses.map((mes) => (
              <th key={mes} scope="col" className={`${CABECALHO} text-right`}>
                {mes}
              </th>
            ))}
            <th scope="col" className={`${CABECALHO} text-right`}>
              Saldo hoje
            </th>
            <th scope="col" className={`${CABECALHO} pl-6`}>
              Comprar até
            </th>
          </tr>
        </thead>
        <tbody>
          {conteudo.insumos.map((linha) => (
            <LinhaDaProjecao key={linha.id} conteudo={conteudo} linha={linha} aoVerCalculo={props.aoVerCalculo} />
          ))}
        </tbody>
        {conteudo.podeVerReais === 'sim' ? <RodapeDaProjecao conteudo={conteudo} /> : null}
      </table>
    </div>
  );
}
