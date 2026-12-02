import type { FazendaDaCarteira } from '@central/aplicacao';
import { Check, ChevronDown, Sprout } from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { localDaFazenda } from '../caminhos.ts';

export type PropsDoSeletorDeFazenda = {
  readonly atual: FazendaDaCarteira;
  readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
  readonly enderecoDe: (fazenda: FazendaDaCarteira) => string;
};

type EstadoDoSeletor = 'aberto' | 'fechado';

function useFecharAoClicarFora(raiz: RefObject<HTMLElement | null>, estado: EstadoDoSeletor, fechar: () => void) {
  useEffect(() => {
    if (estado === 'fechado') return;
    const aoClicar = (evento: MouseEvent) => {
      if (evento.target instanceof Node && raiz.current?.contains(evento.target) !== true) fechar();
    };
    document.addEventListener('mousedown', aoClicar);
    return () => {
      document.removeEventListener('mousedown', aoClicar);
    };
  }, [raiz, estado, fechar]);
}

type EstadoDaOpcao = 'selecionada' | 'outra';

function OpcaoDaFazenda(props: {
  readonly fazenda: FazendaDaCarteira;
  readonly estado: EstadoDaOpcao;
  readonly para: string;
  readonly aoEscolher: () => void;
}) {
  const local = localDaFazenda(props.fazenda);
  const selecionada = props.estado === 'selecionada';
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        to={props.para}
        aria-current={selecionada ? 'page' : undefined}
        onClick={props.aoEscolher}
        className={`flex items-center gap-3 py-2.5 pr-4 transition-colors duration-150 hover:bg-secondary focus-visible:-outline-offset-2 ${selecionada ? 'border-l-3 border-primary bg-secondary pl-[13px]' : 'pl-4'}`}
      >
        <span className="flex grow flex-col">
          <span className="text-sm leading-[18px] font-medium text-foreground">{props.fazenda.nome}</span>
          {local === '' ? null : <span className="text-xs leading-4 text-muted-foreground">{local}</span>}
        </span>
        {selecionada ? <Check aria-hidden="true" className="size-4 shrink-0 text-primary" /> : null}
      </Link>
    </li>
  );
}

function GatilhoDoSeletor({
  atual,
  estado,
  idDaLista,
  ref,
  aoAlternar,
}: {
  readonly atual: FazendaDaCarteira;
  readonly estado: EstadoDoSeletor;
  readonly idDaLista: string;
  readonly ref: RefObject<HTMLButtonElement | null>;
  readonly aoAlternar: () => void;
}) {
  const local = localDaFazenda(atual);
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={estado === 'aberto'}
      aria-controls={idDaLista}
      aria-label={`Fazenda: ${atual.nome}. Trocar de fazenda`}
      onClick={aoAlternar}
      className="flex h-10 cursor-pointer items-center gap-2.5 border border-input bg-card px-3 transition-colors duration-150 hover:border-foreground"
    >
      <Sprout aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground" />
      <span className="text-sm leading-[18px] font-semibold whitespace-nowrap text-foreground">{atual.nome}</span>
      {local === '' ? null : (
        <span className="text-[13px] leading-4 whitespace-nowrap text-muted-foreground">· {local}</span>
      )}
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-foreground" />
    </button>
  );
}

export function SeletorDeFazenda({ atual, fazendas, enderecoDe }: PropsDoSeletorDeFazenda) {
  const [estado, setEstado] = useState<EstadoDoSeletor>('fechado');
  const idDaLista = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const fechar = () => {
    setEstado('fechado');
  };
  useFecharAoClicarFora(raiz, estado, fechar);

  return (
    <div
      ref={raiz}
      className="relative self-start"
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape' || estado === 'fechado') return;
        fechar();
        gatilho.current?.focus();
      }}
    >
      <GatilhoDoSeletor
        atual={atual}
        estado={estado}
        idDaLista={idDaLista}
        ref={gatilho}
        aoAlternar={() => {
          setEstado((anterior) => (anterior === 'aberto' ? 'fechado' : 'aberto'));
        }}
      />
      <ul
        id={idDaLista}
        aria-label="Fazendas do cliente"
        hidden={estado === 'fechado'}
        className="absolute top-full left-0 z-20 mt-1.5 w-[420px] border border-border bg-popover shadow-flutuante"
      >
        {fazendas.map((fazenda) => (
          <OpcaoDaFazenda
            key={fazenda.fazendaId}
            fazenda={fazenda}
            estado={fazenda.fazendaId === atual.fazendaId ? 'selecionada' : 'outra'}
            para={enderecoDe(fazenda)}
            aoEscolher={fechar}
          />
        ))}
      </ul>
    </div>
  );
}
