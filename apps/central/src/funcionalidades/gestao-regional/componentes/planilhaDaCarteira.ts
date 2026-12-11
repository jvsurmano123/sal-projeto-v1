import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { textoDoDia } from '../../comum';
import { numeroOuSemBase, SEM_BASE } from './celulasDaPlanilha.ts';
import { filtrarCarteira, type FiltroDaCarteira } from './colunasDaCarteira.tsx';
import type { AreaForaDaMeta, CarteiraDaRegiaoDeExemplo, FaixaDaSaude } from '../tipos.ts';

const FAIXA: Readonly<Record<FaixaDaSaude, string>> = {
  ok: 'Na meta',
  warning: 'Atenção',
  danger: 'Crítico',
  sem_base: 'Sem base',
};

export const ROTULO_DO_FILTRO_DA_CARTEIRA: Readonly<Record<FiltroDaCarteira, string>> = {
  todos: 'Todos',
  criticos: 'Crítico e atenção',
  renovacao: 'Renovação em 60 dias',
  satisfacao_baixa: 'Satisfação baixa',
  sem_consultor: 'Sem consultor',
};

function areasDaFaixa(areas: ReadonlyArray<AreaForaDaMeta>, faixa: AreaForaDaMeta['faixa']) {
  return areas
    .filter((area) => area.faixa === faixa)
    .map(({ area }) => area)
    .join(', ');
}

export function abasDaPlanilhaDaCarteira(
  carteira: CarteiraDaRegiaoDeExemplo,
  filtro: FiltroDaCarteira,
): ReadonlyArray<AbaDaPlanilha> {
  const clientes = filtrarCarteira(carteira.clientes, filtro);
  return [
    {
      nome: 'Carteira',
      colunas: [
        { titulo: 'Cliente', largura: 30 },
        { titulo: 'Fazendas', largura: 10 },
        { titulo: 'Cabeças', largura: 12 },
        { titulo: 'Responsável', largura: 24 },
        { titulo: 'Saúde', largura: 10 },
        { titulo: 'Faixa', largura: 12 },
        { titulo: 'Áreas em Crítico', largura: 28 },
        { titulo: 'Áreas em Atenção', largura: 28 },
        { titulo: 'Implantação', largura: 24 },
        { titulo: 'NPS', largura: 10 },
        { titulo: 'Renovação', largura: 14 },
        { titulo: 'Nota da renovação', largura: 24 },
      ],
      linhas: clientes.map((cliente) => [
        cliente.nome,
        cliente.fazendas,
        cliente.cabecas,
        cliente.responsavel,
        numeroOuSemBase(cliente.saude),
        cliente.saude === null ? FAIXA.sem_base : FAIXA[cliente.faixa],
        areasDaFaixa(cliente.foraDaMeta, 'danger'),
        areasDaFaixa(cliente.foraDaMeta, 'warning'),
        cliente.implantacao,
        numeroOuSemBase(cliente.nps),
        cliente.renovacaoDia === null ? SEM_BASE : textoDoDia(cliente.renovacaoDia),
        cliente.renovacaoNota,
      ]),
    },
    {
      nome: 'Filtro',
      colunas: [
        { titulo: 'Item', largura: 24 },
        { titulo: 'Valor', largura: 36 },
      ],
      linhas: [
        ['Região', carteira.regiao],
        ['Filtro aplicado', ROTULO_DO_FILTRO_DA_CARTEIRA[filtro]],
        ['Clientes exportados', clientes.length],
        ['Clientes da região', carteira.totalDeClientes],
      ],
    },
  ];
}
