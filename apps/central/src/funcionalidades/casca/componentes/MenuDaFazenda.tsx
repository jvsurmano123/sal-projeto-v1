import type { FazendaDaPessoa } from '@central/aplicacao';
import { LayoutGrid } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { podeAbrirAreaDaFazenda, type PapelDaPessoaNaFazenda } from '@central/dominio';
import { BotaoSair } from '../../acesso';
import { caminhoNaFazenda } from '../caminhos.ts';
import { gruposDaFazenda } from '../menuDaFazenda.ts';
import { ItemDoMenu, type ModoDoMenu } from './ItemDoMenu.tsx';
import { InicioDoGrupo, MarcaDoMenu } from './MenuLateral.tsx';

export const NOME_DO_PERFIL: Record<PapelDaPessoaNaFazenda, string> = {
  dono_cliente: 'Dono',
  admin: 'Dono (admin)',
  gerente: 'Gerente',
  capataz: 'Capataz',
  vaqueiro: 'Vaqueiro',
  suplementador: 'Suplementador',
  leitura: 'Só leitura',
};

export function EscolhaDaFazenda(props: {
  readonly atual: FazendaDaPessoa;
  readonly fazendas: ReadonlyArray<FazendaDaPessoa>;
}) {
  const navegar = useNavigate();
  return (
    <label className="flex flex-col gap-0.5 border border-input bg-card px-3 py-1.5">
      <span className="text-xs text-muted-foreground">Fazenda</span>
      <select
        value={props.atual.fazendaId}
        onChange={(evento) => {
          void navegar(caminhoNaFazenda(evento.target.value, 'inicio'));
        }}
        className="w-full bg-card text-sm font-semibold text-foreground"
      >
        {props.fazendas.map((fazenda) => (
          <option key={fazenda.fazendaId} value={fazenda.fazendaId}>
            {fazenda.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MenuDaFazenda(props: {
  readonly modo: ModoDoMenu;
  readonly aoAlternar: () => void;
  readonly atual: FazendaDaPessoa;
  readonly fazendas: ReadonlyArray<FazendaDaPessoa>;
}) {
  const { modo, atual } = props;
  const aberto = modo === 'aberto';
  return (
    <aside
      aria-label="Menu lateral"
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-sidebar md:flex ${aberto ? 'w-66' : 'w-18'}`}
    >
      <MarcaDoMenu modo={modo} aoAlternar={props.aoAlternar} />
      {aberto ? (
        <div className="px-3 pt-3">
          <EscolhaDaFazenda atual={atual} fazendas={props.fazendas} />
        </div>
      ) : null}
      <nav
        aria-label="Navegação principal"
        className={`flex grow flex-col gap-0.5 overflow-y-auto py-3 ${aberto ? 'px-3' : 'items-center'}`}
      >
        {gruposDaFazenda(atual).map(({ titulo, itens }, posicao) => (
          <div key={titulo} className="flex flex-col gap-0.5">
            {posicao === 0 ? null : <InicioDoGrupo modo={modo} titulo={titulo} posicao="seguinte" />}
            {itens.map((item) => (
              <ItemDoMenu key={item.para} {...item} modo={modo} />
            ))}
          </div>
        ))}
      </nav>
      {podeAbrirAreaDaFazenda(atual.papel, 'campo') ? (
        <Link
          to={caminhoNaFazenda(atual.fazendaId, 'campo')}
          aria-label="Abrir modo campo"
          className="flex h-10 shrink-0 items-center gap-2.5 border-t border-border px-5 text-sm font-medium hover:bg-card"
        >
          <LayoutGrid aria-hidden="true" className="size-4.5 shrink-0" />
          {aberto ? 'Abrir modo campo' : null}
        </Link>
      ) : null}
      {aberto ? (
        <div className="flex items-center gap-3 border-t border-border px-5 py-3.5">
          <p className="grow text-xs text-muted-foreground">
            {NOME_DO_PERFIL[atual.papel]} · {atual.nome}
          </p>
          <BotaoSair />
        </div>
      ) : null}
    </aside>
  );
}
