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
  { titulo: 'Custo do mês (R$)', largura: 22 },
];

const COLUNAS_DA_DIRETORIA: ReadonlyArray<ColunaDaPlanilha> = [
  { titulo: 'Mensalidade (R$)', largura: 22 },
  { titulo: 'Margem (R$)', largura: 22 },
  { titulo: 'Margem (%)', largura: 22 },
];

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
    semContrato(valores) ? CONTRATO_NAO_CADASTRADO : numeroOuSemBase(valores.custoDoMes),
  ];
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
  const base = [cliente.cliente, cliente.consultor, ...celulasBase(cliente)];
  return visao === 'margem' ? [...base, ...celulasDaDiretoria(cliente)] : base;
}

function linhaDoTotal(total: TotalDoCusto, visao: VisaoDoCusto): LinhaDaPlanilha {
  const base = [total.rotulo, null, ...celulasBase(total)];
  return visao === 'margem' ? [...base, ...celulasDaDiretoria(total)] : base;
}

export function abasDaPlanilhaDoCusto(
  custo: CapacidadeEMargemDeExemplo,
  visao: VisaoDoCusto,
): ReadonlyArray<AbaDaPlanilha> {
  return [
    {
      nome: visao === 'margem' ? 'Margem por cliente' : 'Custo por cliente',
      colunas: visao === 'margem' ? [...COLUNAS_BASE, ...COLUNAS_DA_DIRETORIA] : COLUNAS_BASE,
      linhas: [...custo.clientes.map((cliente) => linhaDoCliente(cliente, visao)), linhaDoTotal(custo.total, visao)],
    },
  ];
}

export function baseDoNomeDoCusto(visao: VisaoDoCusto): string {
  return visao === 'margem' ? 'margem-por-cliente' : 'custo-por-cliente';
}
