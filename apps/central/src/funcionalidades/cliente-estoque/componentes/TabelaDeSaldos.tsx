import type { InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Link } from 'react-router';
import { TabelaDeLeitura, inteiroPtBr, type ColunaDeLeitura } from '../../cliente/index.ts';
import { reaisCompactos } from './formatacao.ts';
import { SeloDoInsumo } from './situacaoDoInsumo.tsx';

type Insumo = InsumoDoSaldoDaTelaDeEstoque;

export type AcoesDoSaldo = {
  readonly aoEntrar: ((insumo: Insumo) => void) | null;
  readonly aoAjustar: ((insumo: Insumo) => void) | null;
};

const SALDO_DESCONHECIDO = 'saldo inicial desconhecido';

function textoDoSaldo(insumo: Insumo) {
  if (insumo.saldoInicial === 'desconhecido') {
    return <span className="font-normal text-muted-foreground">{SALDO_DESCONHECIDO}</span>;
  }
  return `${inteiroPtBr(insumo.saldo)} ${insumo.unidade}`;
}

const ACAO = 'h-6';

function Ponto() {
  return (
    <span aria-hidden="true" className="text-muted-foreground">
      ·
    </span>
  );
}

function BotaoDeAcao(props: { readonly rotulo: string; readonly texto: string; readonly aoClicar: () => void }) {
  return (
    <Botao variante="texto" className={ACAO} aria-label={props.rotulo} onClick={props.aoClicar}>
      {props.texto}
    </Botao>
  );
}

function AcoesDoInsumo(props: { readonly insumo: Insumo; readonly acoes: AcoesDoSaldo }) {
  const { insumo, acoes } = props;
  const { aoEntrar, aoAjustar } = acoes;
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      {aoEntrar === null ? null : (
        <BotaoDeAcao
          rotulo={`Entrada de ${insumo.nome}`}
          texto="Entrada"
          aoClicar={() => {
            aoEntrar(insumo);
          }}
        />
      )}
      {aoEntrar === null || aoAjustar === null ? null : <Ponto />}
      {aoAjustar === null ? null : (
        <BotaoDeAcao
          rotulo={`Ajustar saldo de ${insumo.nome}`}
          texto="Ajustar"
          aoClicar={() => {
            aoAjustar(insumo);
          }}
        />
      )}
    </span>
  );
}

function AcoesDaLinha(props: {
  readonly insumo: Insumo;
  readonly acoes: AcoesDoSaldo;
  readonly enderecoDasBatidas: string;
}) {
  const { insumo } = props;
  if (insumo.tipo === 'suplemento') {
    return (
      <Link
        to={props.enderecoDasBatidas}
        aria-label={`Ver batidas de ${insumo.nome}`}
        className="text-[13px] font-medium text-primary hover:underline"
      >
        Ver batidas
      </Link>
    );
  }
  return <AcoesDoInsumo insumo={insumo} acoes={props.acoes} />;
}

function colunas(
  podeVerReais: 'sim' | 'nao',
  acoes: AcoesDoSaldo,
  enderecoDasBatidas: string,
): ColunaDeLeitura<Insumo>[] {
  const custo: ColunaDeLeitura<Insumo>[] =
    podeVerReais === 'sim'
      ? [
          {
            id: 'custo',
            titulo: 'Custo médio',
            tipo: 'numero',
            celula: (insumo) =>
              insumo.custoMedio === null ? (
                <span className="text-muted-foreground">sem preço</span>
              ) : (
                `${reaisCompactos(insumo.custoMedio)}/${insumo.custoPor}`
              ),
          },
        ]
      : [];
  return [
    {
      id: 'nome',
      titulo: 'Insumo / suplemento',
      tipo: 'texto',
      celula: (insumo) => <span className={insumo.tipo === 'suplemento' ? 'font-bold' : undefined}>{insumo.nome}</span>,
    },
    {
      id: 'saldo',
      titulo: 'Saldo',
      tipo: 'numero',
      celula: textoDoSaldo,
    },
    {
      id: 'minimo',
      titulo: 'Mínimo',
      tipo: 'numero',
      celula: (insumo) => <span className="text-muted-foreground">{inteiroPtBr(insumo.minimo)}</span>,
    },
    {
      id: 'dura',
      titulo: 'Dura',
      tipo: 'numero',
      celula: (insumo) => (insumo.duraDias === null ? '—' : `${String(insumo.duraDias)} dias`),
    },
    ...custo,
    { id: 'situacao', titulo: 'Situação', tipo: 'texto', celula: (insumo) => <SeloDoInsumo insumo={insumo} /> },
    {
      id: 'acoes',
      titulo: 'Ações',
      tipo: 'numero',
      celula: (insumo) => <AcoesDaLinha insumo={insumo} acoes={acoes} enderecoDasBatidas={enderecoDasBatidas} />,
    },
  ];
}

function ListaDoCelular(props: { readonly insumos: readonly Insumo[] }) {
  if (props.insumos.length === 0) return null;
  return (
    <ul aria-label="Saldos de estoque" className="flex flex-col border border-border bg-card lg:hidden">
      {props.insumos.map((insumo) => (
        <li key={insumo.id} className="flex flex-col gap-1 border-t border-border px-4 py-3 first:border-t-0">
          <span className="flex items-baseline justify-between gap-3 text-base leading-6 text-foreground">
            <span className={insumo.tipo === 'suplemento' ? 'font-bold' : undefined}>{insumo.nome}</span>
            <span className="font-semibold tabular-nums">{textoDoSaldo(insumo)}</span>
          </span>
          <span className="flex items-center gap-1.5 text-xs leading-4 text-muted-foreground">
            <SeloDoInsumo insumo={insumo} />
            {insumo.duraDias === null ? null : <span>{`· ${String(insumo.duraDias)} dias`}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TabelaDeSaldos(props: {
  readonly insumos: readonly Insumo[];
  readonly podeVerReais: 'sim' | 'nao';
  readonly acoes: AcoesDoSaldo;
  readonly enderecoDasBatidas: string;
}) {
  return (
    <>
      <ListaDoCelular insumos={props.insumos} />
      <div className="hidden lg:block">
        <TabelaDeLeitura
          rotulo="Saldos de estoque"
          colunas={colunas(props.podeVerReais, props.acoes, props.enderecoDasBatidas)}
          linhas={props.insumos}
          chaveDaLinha={(insumo) => insumo.id}
          vazio="Nenhum insumo cadastrado. Cadastre o primeiro insumo para acompanhar o saldo."
        />
      </div>
    </>
  );
}
