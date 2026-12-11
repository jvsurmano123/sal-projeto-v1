import {
  areaDaFazendaLiberada,
  podeAbrirAreaDaFazenda,
  type AreaDaFazenda,
  type PapelDaPessoaNaFazenda,
  type PermissaoDaFazenda,
} from '@central/dominio';
import {
  CalendarDays,
  CircleHelp,
  CookingPot,
  FileCheck2,
  Folder,
  House,
  LayoutGrid,
  ListChecks,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
  UsersRound,
  History,
} from 'lucide-react';
import { caminhoNaFazenda } from './caminhos.ts';
import type { ItemDeMenu } from './menusDaMaxima.ts';

type ItemDaFazenda = Omit<ItemDeMenu, 'para' | 'ativoTambemEm'> & {
  readonly trecho: string;
  readonly area: AreaDaFazenda;
};

type GrupoDaFazenda = { readonly titulo: string; readonly itens: ReadonlyArray<ItemDaFazenda> };

const INICIO: ItemDaFazenda = { trecho: 'inicio', rotulo: 'Início', icone: House, area: 'pbc' };
const ENTREGAS: ItemDaFazenda = { trecho: 'entregas', rotulo: 'Entregas', icone: FileCheck2, area: 'pbc' };
const ACOES: ItemDaFazenda = { trecho: 'acoes', rotulo: 'Ações', icone: ListChecks, area: 'painel' };
const APROVACOES: ItemDaFazenda = {
  trecho: 'aprovacoes',
  rotulo: 'Aprovações',
  icone: ShieldCheck,
  area: 'aprovacoes',
};
const DESPESAS: ItemDaFazenda = { trecho: 'despesas', rotulo: 'Despesas e reembolso', icone: Receipt, area: 'valores' };
const CAMPO: ItemDaFazenda = { trecho: 'campo', rotulo: 'Campo', icone: LayoutGrid, area: 'campo' };

const GRUPOS: ReadonlyArray<GrupoDaFazenda> = [
  { titulo: 'Início', itens: [{ ...INICIO, rotulo: 'Início · PBC' }] },
  {
    titulo: 'Operação',
    itens: [
      { trecho: 'rebanho', rotulo: 'Rebanho', icone: UsersRound, area: 'painel' },
      { trecho: 'pastagem', rotulo: 'Pastagem', icone: Sprout, area: 'painel' },
      { trecho: 'nutricao', rotulo: 'Nutrição e suplementos', icone: CookingPot, area: 'pbc' },
      { trecho: 'plano-tatico', rotulo: 'Plano Tático', icone: CalendarDays, area: 'pbc' },
      { trecho: 'estoque', rotulo: 'Estoque e compras', icone: Package, area: 'painel' },
    ],
  },
  {
    titulo: 'Acompanhamento',
    itens: [
      ENTREGAS,
      ACOES,
      APROVACOES,
      { trecho: 'documentos', rotulo: 'Documentos', icone: Folder, area: 'pbc' },
      DESPESAS,
      { trecho: 'linha-do-tempo', rotulo: 'Linha do tempo', icone: History, area: 'painel' },
      { trecho: 'distribuicoes', rotulo: 'Histórico de distribuições', icone: Truck, area: 'pbc' },
    ],
  },
  {
    titulo: 'Administração',
    itens: [
      { trecho: 'equipe', rotulo: 'Equipe e permissões', icone: Users, area: 'equipe' },
      { trecho: 'configuracoes', rotulo: 'Configurações da fazenda', icone: Settings, area: 'configuracoes' },
      { trecho: 'ajuda', rotulo: 'Ajuda', icone: CircleHelp, area: 'painel' },
    ],
  },
];

export type PessoaNaFazenda = {
  readonly fazendaId: string;
  readonly papel: PapelDaPessoaNaFazenda;
  readonly permissoes: ReadonlyArray<PermissaoDaFazenda>;
};

function itensLiberados(pessoa: PessoaNaFazenda, itens: ReadonlyArray<ItemDaFazenda>) {
  return itens
    .filter(({ area }) => areaDaFazendaLiberada(pessoa, area))
    .map(({ trecho, rotulo, icone }): ItemDeMenu => ({
      para: caminhoNaFazenda(pessoa.fazendaId, trecho),
      rotulo,
      icone,
    }));
}

export function gruposDaFazenda(pessoa: PessoaNaFazenda) {
  return GRUPOS.map(({ titulo, itens }) => ({ titulo, itens: itensLiberados(pessoa, itens) })).filter(
    ({ itens }) => itens.length > 0,
  );
}

export function atalhosDaFazenda(pessoa: PessoaNaFazenda): ReadonlyArray<ItemDeMenu> {
  const segundo = podeAbrirAreaDaFazenda(pessoa.papel, 'aprovacoes') ? APROVACOES : ENTREGAS;
  return [
    ...itensLiberados(pessoa, [INICIO, segundo, ACOES, CAMPO]),
    { para: caminhoNaFazenda(pessoa.fazendaId, 'mais'), rotulo: 'Mais', icone: Menu },
  ];
}
