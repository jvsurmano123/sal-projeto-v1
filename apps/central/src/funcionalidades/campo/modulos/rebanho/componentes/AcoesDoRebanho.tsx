import { ArrowLeftRight, CircleMinus, CirclePlus, FileText, Scale } from 'lucide-react';
import type { ComponentType } from 'react';
import { Link } from 'react-router';

type PropsDoIcone = { readonly size?: number; readonly strokeWidth?: number; readonly 'aria-hidden'?: 'true' };

function IconeDaDesmama({ size = 24, strokeWidth = 2, ...resto }: PropsDoIcone) {
  return (
    <svg
      {...resto}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    >
      <path d="M3 7h13l-3-3M21 17H8l3 3" />
    </svg>
  );
}

type Acao = {
  readonly chave: string;
  readonly rotulo: string;
  readonly icone: ComponentType<PropsDoIcone>;
  readonly caminho: string;
};

const ACOES: ReadonlyArray<Acao> = [
  { chave: 'nascimento', rotulo: 'Nascimento', icone: CirclePlus, caminho: 'nascimento' },
  { chave: 'morte', rotulo: 'Morte', icone: CircleMinus, caminho: 'morte' },
  { chave: 'transferencia', rotulo: 'Transferência', icone: ArrowLeftRight, caminho: 'transferencia' },
  { chave: 'pesagem', rotulo: 'Pesagem', icone: Scale, caminho: 'pesagem' },
  { chave: 'desmama', rotulo: 'Desmama e categoria', icone: IconeDaDesmama, caminho: 'desmama' },
  { chave: 'comercio', rotulo: 'Compra, venda e abate', icone: FileText, caminho: 'compra-venda-abate' },
];

export type PropsAcoesDoRebanho = {
  readonly base: string;
  readonly comComercio: boolean;
  readonly sugestoes: number;
};

type PropsTile = { readonly acao: Acao; readonly para: string; readonly contador: number };

function Tile({ acao, para, contador }: PropsTile) {
  const Icone = acao.icone;
  return (
    <Link
      to={para}
      className="relative flex h-24 min-w-0 flex-col items-center justify-center gap-1.5 border-2 border-foreground bg-card px-2 text-center text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary"
    >
      <Icone aria-hidden="true" size={28} strokeWidth={2} />
      <span className="text-base leading-5 font-semibold">{acao.rotulo}</span>
      {contador > 0 ? (
        <>
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-status-warning px-1.5 text-base font-bold text-primary-foreground tabular-nums"
          >
            {contador}
          </span>
          <span className="sr-only">{`, ${String(contador)} a fazer`}</span>
        </>
      ) : null}
    </Link>
  );
}

export function AcoesDoRebanho({ base, comComercio, sugestoes }: PropsAcoesDoRebanho) {
  const visiveis = ACOES.filter(({ chave }) => chave !== 'comercio' || comComercio);
  return (
    <nav aria-label="Lançamentos do rebanho" className="grid grid-cols-2 gap-2">
      {visiveis.map((acao) => (
        <Tile
          key={acao.chave}
          acao={acao}
          para={`${base}/${acao.caminho}`}
          contador={acao.chave === 'desmama' ? sugestoes : 0}
        />
      ))}
    </nav>
  );
}
