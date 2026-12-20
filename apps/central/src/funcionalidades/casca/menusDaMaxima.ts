import { podeAbrirArea, type AreaDaMaxima, type PapelNaEquipeMaxima } from '@central/dominio';
import {
  BookOpen,
  Briefcase,
  Calendar,
  ChartNoAxesColumn,
  CircleHelp,
  Cpu,
  FileText,
  Gauge,
  LifeBuoy,
  ListChecks,
  Percent,
  Receipt,
  ShieldCheck,
  Smile,
  Sun,
  TrendingUp,
  TriangleAlert,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { CAMINHO_DA_CARTEIRA, CAMINHO_DAS_FAZENDAS, CAMINHOS_DA_MAXIMA as C } from './caminhos.ts';

export type ItemDeMenu = {
  readonly para: string;
  readonly rotulo: string;
  readonly icone: LucideIcon;
  readonly ativoTambemEm?: ReadonlyArray<string>;
  readonly somentePara?: ReadonlyArray<PapelNaEquipeMaxima>;
};

export type GrupoDeMenu = {
  readonly titulo: string;
  readonly area: AreaDaMaxima;
  readonly itens: ReadonlyArray<ItemDeMenu>;
};

const ITEM = {
  meuDia: { para: C.meuDia, rotulo: 'Meu dia', icone: Sun, ativoTambemEm: [C.visitas] },
  carteira: {
    para: CAMINHO_DA_CARTEIRA,
    rotulo: 'Carteira',
    icone: Briefcase,
    ativoTambemEm: [CAMINHO_DAS_FAZENDAS, '/clientes', C.implantacao],
  },
  agenda: { para: C.agenda, rotulo: 'Agenda', icone: Calendar },
  alertas: { para: C.alertas, rotulo: 'Alertas', icone: TriangleAlert },
  acoes: { para: C.acoes, rotulo: 'Ações', icone: ListChecks },
  equipe: { para: C.equipe, rotulo: 'Equipe', icone: UsersRound, ativoTambemEm: [C.distribuir] },
  aprovacoes: { para: C.aprovacoes, rotulo: 'Aprovações', icone: ShieldCheck },
  previsaoDeNucleo: { para: C.previsaoDeNucleo, rotulo: 'Previsão de núcleo', icone: TrendingUp },
  suporte: { para: C.suporte, rotulo: 'Suporte', icone: LifeBuoy },
} as const satisfies Readonly<Record<string, ItemDeMenu>>;

const GRUPOS: ReadonlyArray<GrupoDeMenu> = [
  {
    titulo: 'Rotina',
    area: 'rotina',
    itens: [ITEM.meuDia, ITEM.carteira, ITEM.agenda, ITEM.alertas, ITEM.acoes],
  },
  {
    titulo: 'Gestão',
    area: 'gestao',
    itens: [
      ITEM.equipe,
      ITEM.aprovacoes,
      { para: C.contratos, rotulo: 'Contratos e renovações', icone: FileText },
      { para: C.capacidade, rotulo: 'Capacidade e custo', icone: Gauge },
      { para: C.satisfacao, rotulo: 'Satisfação', icone: Smile },
      { para: C.relatorio, rotulo: 'Relatório gerencial', icone: ChartNoAxesColumn },
    ],
  },
  {
    titulo: 'Diretoria',
    area: 'diretoria',
    itens: [
      { para: C.margem, rotulo: 'Margem por cliente', icone: Percent, somentePara: ['diretoria'] },
      { para: C.custoDeIa, rotulo: 'Custo de IA', icone: Cpu },
    ],
  },
  {
    titulo: 'Planejamento e apoio',
    area: 'rotina',
    itens: [
      ITEM.previsaoDeNucleo,
      { para: C.conhecimento, rotulo: 'Conhecimento', icone: BookOpen },
      { para: C.despesas, rotulo: 'Despesas e km', icone: Receipt },
      { para: C.ajuda, rotulo: 'Ajuda', icone: CircleHelp },
    ],
  },
  { titulo: 'Suporte', area: 'suporte', itens: [ITEM.suporte] },
];

const DA_REGIAO: ReadonlyArray<readonly [ItemDeMenu, ItemDeMenu]> = [
  [
    ITEM.carteira,
    {
      ...ITEM.carteira,
      para: C.carteiraDaRegiao,
      ativoTambemEm: [CAMINHO_DA_CARTEIRA, ...ITEM.carteira.ativoTambemEm],
    },
  ],
  [ITEM.previsaoDeNucleo, { ...ITEM.previsaoDeNucleo, para: C.nucleoDaRegiao, ativoTambemEm: [C.previsaoDeNucleo] }],
];

function paraARegiao(item: ItemDeMenu): ItemDeMenu {
  return DA_REGIAO.find(([daCarteira]) => daCarteira === item)?.[1] ?? item;
}

export function gruposDoMenu(papeis: ReadonlyArray<PapelNaEquipeMaxima>): ReadonlyArray<GrupoDeMenu> {
  const grupos = GRUPOS.filter(({ area }) => podeAbrirArea(papeis, area)).map((grupo) => ({
    ...grupo,
    itens: grupo.itens.filter(
      ({ somentePara }) => somentePara === undefined || somentePara.some((papel) => papeis.includes(papel)),
    ),
  }));
  if (!podeAbrirArea(papeis, 'gestao')) return grupos;
  return grupos.map((grupo) => ({ ...grupo, itens: grupo.itens.map(paraARegiao) }));
}

export function atalhosDoCelular(papeis: ReadonlyArray<PapelNaEquipeMaxima>): ReadonlyArray<ItemDeMenu> {
  if (!podeAbrirArea(papeis, 'rotina')) return podeAbrirArea(papeis, 'suporte') ? [ITEM.suporte] : [];
  return podeAbrirArea(papeis, 'gestao')
    ? [ITEM.meuDia, ITEM.equipe, ITEM.aprovacoes, ITEM.alertas]
    : [ITEM.meuDia, ITEM.carteira, ITEM.agenda, ITEM.alertas];
}

const MENU_DO_NUCLEO: ReadonlyArray<GrupoDeMenu> = [
  { titulo: 'Rotina', area: 'rotina', itens: [ITEM.carteira] },
  { titulo: 'Suporte', area: 'suporte', itens: [ITEM.suporte] },
];

export function menuDoNucleo(papeis: ReadonlyArray<PapelNaEquipeMaxima>): ReadonlyArray<GrupoDeMenu> {
  return MENU_DO_NUCLEO.filter(({ area }) => podeAbrirArea(papeis, area));
}
