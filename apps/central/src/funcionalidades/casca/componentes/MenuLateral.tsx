import type { PapelNaEquipeMaxima } from '@central/dominio';
import { BotaoIcone } from '@central/ui';
import { Briefcase, ChevronsLeft, ChevronsRight, Ruler } from 'lucide-react';
import type { ReactNode } from 'react';
import { BotaoSair, LogoDaMaxima, usePapeisDaSessao } from '../../acesso';
import { ItemDoMenu, type ModoDoMenu } from './ItemDoMenu.tsx';
import { SubitensDosPadroes } from './SubitensDosPadroes.tsx';
import { SimboloDaMaxima } from './SimboloDaMaxima.tsx';

export const CAMINHO_DA_CARTEIRA = '/carteira';
export const CAMINHO_DOS_PADROES = '/padroes';
export const CAMINHO_DAS_FAZENDAS = '/fazendas';
export const CAMINHO_DAS_FORRAGEIRAS = `${CAMINHO_DOS_PADROES}/forrageiras`;
export const CAMINHO_DOS_PARAMETROS_DE_MANEJO = `${CAMINHO_DOS_PADROES}/parametros-de-manejo`;

const NOME_DO_PAPEL: Record<PapelNaEquipeMaxima, string> = {
  consultor: 'Consultor',
  gestor: 'Gestor',
  diretoria: 'Diretoria',
  diretoria_tecnica: 'Diretoria técnica',
};

export function ehDiretoriaTecnica(papeis: ReadonlyArray<PapelNaEquipeMaxima>) {
  return papeis.includes('diretoria_tecnica');
}

type PosicaoDoGrupo = 'primeiro' | 'seguinte';

function TituloDoGrupo({ children, posicao }: { readonly children: string; readonly posicao: PosicaoDoGrupo }) {
  return (
    <p
      className={`px-3 pb-1.5 text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase ${posicao === 'seguinte' ? 'pt-[18px]' : ''}`}
    >
      {children}
    </p>
  );
}

function InicioDoGrupo({
  modo,
  titulo,
  posicao,
}: {
  readonly modo: ModoDoMenu;
  readonly titulo: string;
  readonly posicao: PosicaoDoGrupo;
}) {
  if (modo === 'aberto') return <TituloDoGrupo posicao={posicao}>{titulo}</TituloDoGrupo>;
  if (posicao === 'primeiro') return null;
  return <span aria-hidden="true" className="mx-3 my-2 block h-px w-8 bg-border" />;
}

function MarcaDoMenu({ modo, aoAlternar }: { readonly modo: ModoDoMenu; readonly aoAlternar: () => void }) {
  if (modo === 'recolhido') {
    return (
      <div className="flex h-16 shrink-0 items-center justify-center border-b border-border">
        <SimboloDaMaxima />
      </div>
    );
  }
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border pr-4 pl-5">
      <span className="flex grow items-center">
        <LogoDaMaxima className="w-[138px] shrink-0" />
      </span>
      <BotaoIcone
        aria-label="Recolher o menu"
        aria-expanded
        icone={ChevronsLeft}
        onClick={aoAlternar}
        className="size-8"
      />
    </div>
  );
}

function RodapeDoMenu({ modo, aoAlternar }: { readonly modo: ModoDoMenu; readonly aoAlternar: () => void }) {
  const papeis = usePapeisDaSessao();
  if (modo === 'recolhido') {
    return (
      <div className="flex justify-center border-t border-border py-4">
        <BotaoIcone aria-label="Abrir o menu" aria-expanded={false} icone={ChevronsRight} onClick={aoAlternar} />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 border-t border-border px-5 py-3.5">
      <p className="grow text-xs leading-4 text-muted-foreground">
        {papeis.map((papel) => NOME_DO_PAPEL[papel]).join(' · ')}
      </p>
      <BotaoSair />
    </div>
  );
}

export type PropsDoMenuLateral = {
  readonly modo: ModoDoMenu;
  readonly aoAlternar: () => void;
  readonly contadorDaCarteira?: ReactNode;
};

export function MenuLateral({ modo, aoAlternar, contadorDaCarteira }: PropsDoMenuLateral) {
  const papeis = usePapeisDaSessao();
  return (
    <aside
      aria-label="Menu lateral"
      className={`sticky top-0 flex h-dvh shrink-0 flex-col border-r border-border bg-sidebar ${modo === 'recolhido' ? 'w-18' : 'w-66'}`}
    >
      <MarcaDoMenu modo={modo} aoAlternar={aoAlternar} />
      <nav
        aria-label="Navegação principal"
        className={`flex grow flex-col gap-0.5 py-4 ${modo === 'recolhido' ? 'items-center' : 'px-3'}`}
      >
        <InicioDoGrupo modo={modo} titulo="Rotina" posicao="primeiro" />
        <ItemDoMenu
          para={CAMINHO_DA_CARTEIRA}
          rotulo="Carteira"
          icone={Briefcase}
          ativoTambemEm={[CAMINHO_DAS_FAZENDAS]}
          modo={modo}
          contador={contadorDaCarteira}
        />
        {ehDiretoriaTecnica(papeis) ? (
          <>
            <InicioDoGrupo modo={modo} titulo="Padrões Máxima" posicao="seguinte" />
            <ItemDoMenu para={CAMINHO_DOS_PADROES} rotulo="Padrões e versões" icone={Ruler} modo={modo} />
            {modo === 'aberto' ? (
              <SubitensDosPadroes
                subitens={[
                  { para: CAMINHO_DOS_PADROES, rotulo: 'Visão geral e versões' },
                  { para: CAMINHO_DAS_FORRAGEIRAS, rotulo: 'Forrageiras' },
                  { para: CAMINHO_DOS_PARAMETROS_DE_MANEJO, rotulo: 'Parâmetros de manejo' },
                ]}
              />
            ) : null}
          </>
        ) : null}
      </nav>
      <RodapeDoMenu modo={modo} aoAlternar={aoAlternar} />
    </aside>
  );
}
