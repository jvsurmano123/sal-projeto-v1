import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export const noPaper = '01 · Design system/06 · Componentes · Base/Abas' as const;

export type Aba = {
  id: string;
  rotulo: string;
  desabilitada?: boolean;
};

type PropsDasAbas = {
  rotulo: string;
  abas: readonly Aba[];
  ativa: string;
  aoMudar: (id: string) => void;
  children: ReactNode;
};

const PASSO_DA_TECLA: Partial<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };

function proximaHabilitada(abas: readonly Aba[], atual: number, passo: number) {
  const total = abas.length;
  for (let deslocamento = 1; deslocamento <= total; deslocamento += 1) {
    const indice = (atual + passo * deslocamento + total * total) % total;
    if (!abas[indice]?.desabilitada) return indice;
  }
  return atual;
}

function destinoDaTecla(abas: readonly Aba[], atual: number, tecla: string) {
  if (tecla === 'Home') return proximaHabilitada(abas, -1, 1);
  if (tecla === 'End') return proximaHabilitada(abas, abas.length, -1);
  const passo = PASSO_DA_TECLA[tecla];
  if (passo === undefined) return undefined;
  return proximaHabilitada(abas, atual, passo);
}

type EstadoDaAba = 'ativa' | 'inativa';

function classesDaAba(estado: EstadoDaAba) {
  const base =
    'shrink-0 cursor-pointer px-3.5 py-2.5 font-body text-sm leading-[18px] whitespace-pre focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
  if (estado === 'ativa') return `${base} border-b-2 border-primary font-semibold text-foreground`;
  return `${base} border-b-2 border-transparent text-muted-foreground hover:bg-secondary disabled:hover:bg-transparent`;
}

export function Abas({ rotulo, abas, ativa, aoMudar, children }: PropsDasAbas) {
  const prefixo = useId();
  const botoes = useRef<Map<string, HTMLButtonElement>>(new Map());
  const idDaAba = (id: string) => `${prefixo}-aba-${id}`;
  const idDoPainel = `${prefixo}-painel`;

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const atual = abas.findIndex((aba) => aba.id === ativa);
    const destino = destinoDaTecla(abas, atual, evento.key);
    const aba = destino === undefined ? undefined : abas[destino];
    if (!aba) return;
    evento.preventDefault();
    aoMudar(aba.id);
    botoes.current.get(aba.id)?.focus();
  };

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        aria-label={rotulo}
        onKeyDown={aoTeclar}
        className="flex overflow-x-auto border-b border-border"
      >
        {abas.map((aba) => {
          const selecionada = aba.id === ativa;
          return (
            <button
              key={aba.id}
              ref={(botao) => {
                if (botao) botoes.current.set(aba.id, botao);
              }}
              type="button"
              role="tab"
              id={idDaAba(aba.id)}
              aria-selected={selecionada}
              aria-controls={idDoPainel}
              tabIndex={selecionada ? 0 : -1}
              disabled={aba.desabilitada}
              onClick={() => {
                aoMudar(aba.id);
              }}
              className={classesDaAba(selecionada ? 'ativa' : 'inativa')}
            >
              {aba.rotulo}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={idDoPainel} aria-labelledby={idDaAba(ativa)} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
