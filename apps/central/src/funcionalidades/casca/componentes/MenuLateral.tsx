import { podeAbrirArea, type PapelNaEquipeMaxima } from '@central/dominio';
import { BotaoIcone } from '@central/ui';
import { ChevronsLeft, ChevronsRight, Ruler } from 'lucide-react';
import type { ReactNode } from 'react';
import { BotaoSair, LogoDaMaxima, usePapeisDaSessao } from '../../acesso';
import { CAMINHO_DA_CARTEIRA, CAMINHO_DOS_PADROES, PADROES_DO_MENU, PADROES_DO_NUCLEO } from '../caminhos.ts';
import { gruposDoMenu, menuDoNucleo } from '../menusDaMaxima.ts';
import { ItemDoMenu, type ModoDoMenu } from './ItemDoMenu.tsx';
import { SubitensDosPadroes } from './SubitensDosPadroes.tsx';
import { SeletorDeRegiao } from './SeletorDeRegiao.tsx';
import { SimboloDaMaxima } from './SimboloDaMaxima.tsx';

export const NOME_DO_PAPEL: Record<PapelNaEquipeMaxima, string> = {
  consultor: 'Consultor',
  gestor: 'Gestor',
  diretoria: 'Diretoria',
  diretoria_tecnica: 'Diretoria técnica',
  suporte: 'Suporte',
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

export function InicioDoGrupo({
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

export function MarcaDoMenu({ modo, aoAlternar }: { readonly modo: ModoDoMenu; readonly aoAlternar: () => void }) {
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

export type VarianteDoMenu = 'nucleo' | 'completo';

export type PropsDoMenuLateral = {
  readonly modo: ModoDoMenu;
  readonly aoAlternar: () => void;
  readonly contadorDaCarteira?: ReactNode;
  readonly variante: VarianteDoMenu;
};

function ItensDaMaxima({ modo, contadorDaCarteira, variante }: Omit<PropsDoMenuLateral, 'aoAlternar'>) {
  const papeis = usePapeisDaSessao();
  const grupos = variante === 'completo' ? gruposDoMenu(papeis) : menuDoNucleo(papeis);
  return grupos.map(({ titulo, itens }, posicao) => (
    <div key={titulo} className="flex flex-col gap-0.5">
      <InicioDoGrupo modo={modo} titulo={titulo} posicao={posicao === 0 ? 'primeiro' : 'seguinte'} />
      {itens.map((item) => (
        <ItemDoMenu
          key={item.para}
          {...item}
          modo={modo}
          contador={item.para === CAMINHO_DA_CARTEIRA ? contadorDaCarteira : undefined}
        />
      ))}
    </div>
  ));
}

function ItensDosPadroes({ modo, variante }: Pick<PropsDoMenuLateral, 'modo' | 'variante'>) {
  return (
    <>
      <InicioDoGrupo modo={modo} titulo="Padrões Máxima" posicao="seguinte" />
      <ItemDoMenu para={CAMINHO_DOS_PADROES} rotulo="Padrões e versões" icone={Ruler} modo={modo} />
      {modo === 'aberto' ? (
        <SubitensDosPadroes subitens={variante === 'completo' ? PADROES_DO_MENU : PADROES_DO_NUCLEO} />
      ) : null}
    </>
  );
}

export function MenuLateral({ modo, aoAlternar, contadorDaCarteira, variante }: PropsDoMenuLateral) {
  const papeis = usePapeisDaSessao();
  return (
    <aside
      aria-label="Menu lateral"
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-sidebar md:flex ${modo === 'recolhido' ? 'w-18' : 'w-66'}`}
    >
      <MarcaDoMenu modo={modo} aoAlternar={aoAlternar} />
      {modo === 'aberto' && variante === 'completo' ? <SeletorDeRegiao /> : null}
      <nav
        aria-label="Navegação principal"
        className={`flex grow flex-col gap-0.5 overflow-y-auto py-4 ${modo === 'recolhido' ? 'items-center' : 'px-3'}`}
      >
        <ItensDaMaxima modo={modo} contadorDaCarteira={contadorDaCarteira} variante={variante} />
        {podeAbrirArea(papeis, 'padroes') ? <ItensDosPadroes modo={modo} variante={variante} /> : null}
      </nav>
      <RodapeDoMenu modo={modo} aoAlternar={aoAlternar} />
    </aside>
  );
}
