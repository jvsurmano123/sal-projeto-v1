import type { OrigemDosDados } from './tipos.ts';

export type CargaDoConsultor = {
  readonly id: string;
  readonly nome: string;
  readonly horas: number;
  readonly capacidade: number | null;
};

export type CustoDoCliente = {
  readonly id: string;
  readonly cliente: string;
  readonly consultor: string;
  readonly horasDeVisita: number;
  readonly horasDeEscritorio: number | null;
  readonly despesas: number | null;
  readonly repassado: number | null;
  readonly custoDoMes: number | null;
  readonly mensalidade: number | null;
  readonly contrato: 'cadastrado' | 'nao_cadastrado';
};

export type TotalDoCusto = {
  readonly rotulo: string;
  readonly horasDeVisita: number;
  readonly horasDeEscritorio: number | null;
  readonly despesas: number | null;
  readonly repassado: number | null;
  readonly custoDoMes: number | null;
  readonly mensalidade: number | null;
};

export type CapacidadeEMargemDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly alcance: string;
  readonly periodo: string;
  readonly carga: ReadonlyArray<CargaDoConsultor>;
  readonly clientes: ReadonlyArray<CustoDoCliente>;
  readonly total: TotalDoCusto;
};

export type RespostaDeSatisfacao = {
  readonly id: string;
  readonly nota: number;
  readonly escala: '1 a 5' | '0 a 10';
  readonly titulo: string;
  readonly comentario: string;
  readonly origem: string;
};

export type SatisfacaoDoConsultor = {
  readonly nome: string;
  readonly nps: number | null;
  readonly visita: number | null;
  readonly observacao: string;
};

export type SatisfacaoDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly trimestre: string;
  readonly nps: number | null;
  readonly respondentes: number;
  readonly donos: number;
  readonly promotores: number;
  readonly neutros: number;
  readonly detratores: number;
  readonly notaDasVisitas: number | null;
  readonly notasDasVisitas: number | null;
  readonly notaDasEntregas: number | null;
  readonly notasDasEntregas: number | null;
  readonly notasBaixas: number | null;
  readonly respostas: ReadonlyArray<RespostaDeSatisfacao>;
  readonly consultores: ReadonlyArray<SatisfacaoDoConsultor>;
};

export type ClienteParaDistribuir = {
  readonly id: string;
  readonly nome: string;
  readonly detalhe: string;
  readonly horasPorMes: number;
  readonly responsavel: string;
  readonly secundario: string;
  readonly trocaAte: string | null;
  readonly semConsultor: boolean;
};

export type DistribuicaoDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly hoje: string;
  readonly consultores: ReadonlyArray<CargaDoConsultor>;
  readonly clientes: ReadonlyArray<ClienteParaDistribuir>;
};

export type SecaoDoRelatorio = {
  readonly id: string;
  readonly rotulo: string;
  readonly exigeDiretoria: 'sim' | 'nao';
  readonly marcadaDeInicio: 'sim' | 'nao';
};

export type IndicadorDoRelatorio = { readonly rotulo: string; readonly valor: string };

export type RelatorioGerencialDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly periodo: string;
  readonly regiao: string;
  readonly manchete: string;
  readonly resumo: string;
  readonly geradoEm: string;
  readonly secoes: ReadonlyArray<SecaoDoRelatorio>;
  readonly indicadores: ReadonlyArray<IndicadorDoRelatorio>;
  readonly carga: ReadonlyArray<CargaDoConsultor>;
};

export type UsoDeIa = { readonly rotulo: string; readonly percentual: number };

export type PessoaDoCustoDeIa = {
  readonly id: string;
  readonly nome: string;
  readonly papel: string;
  readonly regiao: string;
  readonly pedidos: number;
  readonly gasto: number;
  readonly cota: number;
};

export type CustoDeIaDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly periodo: string;
  readonly gasto: number;
  readonly orcamento: number;
  readonly projecao: number;
  readonly pessoasQueUsaram: number;
  readonly pessoasComAcesso: number;
  readonly porUso: ReadonlyArray<UsoDeIa>;
  readonly pessoas: ReadonlyArray<PessoaDoCustoDeIa>;
  readonly cotasPorPapel: ReadonlyArray<{ readonly papel: string; readonly cota: number }>;
};
