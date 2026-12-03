import type { SanitarioDoLote } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { CaixaDeNumero } from '../compartilhado/CaixaDeNumero.tsx';
import { SeloDaRotina } from '../compartilhado/SeloDaRotina.tsx';

type PropsDoCartao = { readonly linha: SanitarioDoLote; readonly produto: string };

function Titulo({ linha, produto }: PropsDoCartao) {
  return <h2 className="font-body text-base leading-5 font-semibold">{`${linha.lote.nome} · ${produto}`}</h2>;
}

export function CartaoConcluido({ linha, produto }: PropsDoCartao) {
  return (
    <li className="flex min-h-16 items-center gap-2.5 border border-border bg-card px-3.5 py-2.5">
      <div className="flex min-w-0 grow flex-col">
        <Titulo linha={linha} produto={produto} />
        <p className="text-base leading-5 tabular-nums">{`${numero(linha.aplicadas)} de ${numero(linha.previstas)} cab`}</p>
      </div>
      <SeloDaRotina tom="ok" palavra="Feito" />
    </li>
  );
}

export function CartaoRecolhido({ linha, produto, aoAbrir }: PropsDoCartao & { readonly aoAbrir: () => void }) {
  const atrasada = linha.situacao === 'atrasada';
  return (
    <li>
      <button
        type="button"
        onClick={aoAbrir}
        className="flex min-h-16 w-full items-center gap-2.5 border-2 border-foreground bg-card px-3.5 py-2.5 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary"
      >
        <span className="flex min-w-0 grow flex-col">
          <Titulo linha={linha} produto={produto} />
          <span className="text-base leading-5 tabular-nums">
            {`faltam ${numero(linha.faltam)} cab${atrasada ? ' · atrasada' : ''}`}
          </span>
        </span>
        <span className="text-base font-semibold whitespace-pre text-primary">Dar baixa</span>
      </button>
    </li>
  );
}

type PropsDoAberto = PropsDoCartao & {
  readonly texto: string;
  readonly cabecas: number | null;
  readonly dia: string;
  readonly aoDigitar: (texto: string) => void;
};

export function CartaoAberto({ linha, produto, texto, cabecas, dia, aoDigitar }: PropsDoAberto) {
  const parcial = cabecas !== null && cabecas > 0 && cabecas < linha.faltam;
  return (
    <li className="flex flex-col gap-2.5 border-2 border-primary bg-card p-3.5">
      <Titulo linha={linha} produto={produto} />
      <p className="text-base leading-5 tabular-nums">
        {`previstas ${numero(linha.previstas)} cab · ${String(linha.item.dose)} ${linha.item.unidade}/cab`}
      </p>
      <div className="flex items-end gap-2">
        <CaixaDeNumero
          forte
          className="grow"
          rotulo="Quantas aplicou hoje?"
          nome={`Cabeças em ${linha.lote.nome}`}
          unidade="cab"
          valor={texto}
          aoMudar={aoDigitar}
        />
        <div className="flex w-28 shrink-0 flex-col gap-1.5">
          <p className="text-base leading-5 font-semibold">Dia</p>
          <p className="flex h-14 items-center border-2 border-input bg-card px-2.5 text-base tabular-nums">{dia}</p>
        </div>
      </div>
      {parcial ? (
        <p className="flex justify-between bg-status-warning-soft px-3 py-2.5 text-base leading-5 tabular-nums">
          Baixa parcial
          <span className="font-semibold">{`faltam ${numero(linha.faltam - cabecas)} cab`}</span>
        </p>
      ) : null}
      {linha.situacao === 'parcial' ? (
        <SeloDaRotina tom="warning" palavra={`Parcial · faltam ${numero(linha.faltam)}`} />
      ) : null}
    </li>
  );
}
