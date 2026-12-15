import type { AbaDaPlanilha, ColunaDaPlanilha, LinhaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { numeroOuSemBase, SEM_BASE } from './celulasDaPlanilha.ts';
import { CONTRATO_NAO_CADASTRADO, margemDoCliente, type VisaoDoCusto } from './TabelaDeCusto.tsx';
import type { CapacidadeEMargemDeExemplo, CustoDoCliente, TotalDoCusto } from '../tiposDosCustos.ts';

const COLUNAS_BASE: ReadonlyArray<ColunaDaPlanilha> = [
  { titulo: 'Cliente', largura: 30 },
  { titulo: 'Consultor', largura: 24 },
  { titulo: 'Horas de visita', largura: 16 },
  { titulo: 'Horas de escritório (≈ estimado)', largura: 22 },
  { titulo: 'Despesas da Máxima (R$)', largura: 20 },
  { titulo: 'Repassado ao cliente (R$)', largura: 22 },
];

const COLUNA_DO_CUSTO: ColunaDaPlanilha = { titulo: 'Custo do mês (R$)', largura: 22 };

const COLUNAS_DA_DIRETORIA: ReadonlyArray<ColunaDaPlanilha> = [
  { titulo: 'Mensalidade (R$)', largura: 22 },
  { titulo: 'Margem (R$)', largura: 22 },
  { titulo: 'Margem (%)', largura: 22 },
];

const NOME_DA_ABA: Readonly<Record<VisaoDoCusto, string>> = {
  horas: 'Horas por cliente',
  capacidade: 'Custo por cliente',
  margem: 'Margem por cliente',
};

const BASE_DO_NOME: Readonly<Record<VisaoDoCusto, string>> = {
  horas: 'horas-por-cliente',
  capacidade: 'custo-por-cliente',
  margem: 'margem-por-cliente',
};

type ValoresDoCusto = Pick<
  TotalDoCusto,
  'horasDeVisita' | 'horasDeEscritorio' | 'despesas' | 'repassado' | 'custoDoMes' | 'mensalidade'
>;

function semContrato(custo: { readonly contrato?: CustoDoCliente['contrato'] }) {
  return custo.contrato === 'nao_cadastrado';
}

function celulasBase(valores: ValoresDoCusto & { readonly contrato?: CustoDoCliente['contrato'] }): LinhaDaPlanilha {
  return [
    valores.horasDeVisita,
    numeroOuSemBase(valores.horasDeEscritorio),
    numeroOuSemBase(valores.despesas),
    numeroOuSemBase(valores.repassado),
  ];
}

function celulaDoCusto(valores: ValoresDoCusto & { readonly contrato?: CustoDoCliente['contrato'] }) {
  return semContrato(valores) ? CONTRATO_NAO_CADASTRADO : numeroOuSemBase(valores.custoDoMes);
}

function celulasDaVisao(
  valores: ValoresDoCusto & { readonly contrato?: CustoDoCliente['contrato'] },
  visao: VisaoDoCusto,
): LinhaDaPlanilha {
  if (visao === 'horas') return celulasBase(valores);
  const comCusto = [...celulasBase(valores), celulaDoCusto(valores)];
  return visao === 'margem' ? [...comCusto, ...celulasDaDiretoria(valores)] : comCusto;
}

function colunasDaVisao(visao: VisaoDoCusto): ReadonlyArray<ColunaDaPlanilha> {
  if (visao === 'horas') return COLUNAS_BASE;
  const comCusto = [...COLUNAS_BASE, COLUNA_DO_CUSTO];
  return visao === 'margem' ? [...comCusto, ...COLUNAS_DA_DIRETORIA] : comCusto;
}

function celulasDaDiretoria(valores: ValoresDoCusto & { readonly contrato?: CustoDoCliente['contrato'] }) {
  if (semContrato(valores)) return [CONTRATO_NAO_CADASTRADO, CONTRATO_NAO_CADASTRADO, CONTRATO_NAO_CADASTRADO];
  const margem = margemDoCliente(valores);
  return [
    numeroOuSemBase(valores.mensalidade),
    margem === null ? SEM_BASE : margem.valor,
    margem === null ? SEM_BASE : margem.percentual,
  ];
}

function linhaDoCliente(cliente: CustoDoCliente, visao: VisaoDoCusto): LinhaDaPlanilha {
  return [cliente.cliente, cliente.consultor, ...celulasDaVisao(cliente, visao)];
}

function linhaDoTotal(total: TotalDoCusto, visao: VisaoDoCusto): LinhaDaPlanilha {
  return [total.rotulo, null, ...celulasDaVisao(total, visao)];
}

export function abasDaPlanilhaDoCusto(
  custo: CapacidadeEMargemDeExemplo,
  visao: VisaoDoCusto,
): ReadonlyArray<AbaDaPlanilha> {
  return [
    {
      nome: NOME_DA_ABA[visao],
      colunas: colunasDaVisao(visao),
      linhas: [...custo.clientes.map((cliente) => linhaDoCliente(cliente, visao)), linhaDoTotal(custo.total, visao)],
    },
  ];
}

export function baseDoNomeDoCusto(visao: VisaoDoCusto): string {
  return BASE_DO_NOME[visao];
}
