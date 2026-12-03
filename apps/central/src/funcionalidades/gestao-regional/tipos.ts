export type SituacaoDaCarga = 'sobrecarga' | 'critico' | 'na_meta' | 'troca_temporaria' | 'sem_base';

export type OrigemDosDados = 'banco' | 'exemplo';

export type ConsultorDaEquipe = {
  readonly id: string;
  readonly nome: string;
  readonly iniciais: string;
  readonly detalhe: string;
  readonly visitasFeitas: number;
  readonly visitasContratadas: number | null;
  readonly entregasEmDia: number | null;
  readonly entregasPrevistas: number | null;
  readonly alertas: number | null;
  readonly clientesNoVermelho: number | null;
  readonly horas: number | null;
  readonly capacidade: number | null;
  readonly situacao: SituacaoDaCarga;
  readonly visitasDaSemana: number;
  readonly entregasAVencer: number | null;
};

export type EquipeDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly periodo: string;
  readonly clientes: number;
  readonly visitasAtrasadas: number;
  readonly entregasAlvo: number | null;
  readonly entregasPercentual: number | null;
  readonly clientesNoVermelho: number | null;
  readonly renovacoesEm60Dias: number;
  readonly cargaMedia: number | null;
  readonly consultoresAcimaDaCapacidade: number | null;
  readonly consultores: ReadonlyArray<ConsultorDaEquipe>;
};

export type FaixaDaSaude = 'ok' | 'warning' | 'danger' | 'sem_base';

export type AreaForaDaMeta = { readonly area: string; readonly faixa: 'warning' | 'danger' };

export type ClienteDaRegiao = {
  readonly id: string;
  readonly nome: string;
  readonly fazendas: number;
  readonly cabecas: number;
  readonly responsavel: string;
  readonly saude: number | null;
  readonly faixa: FaixaDaSaude;
  readonly foraDaMeta: ReadonlyArray<AreaForaDaMeta>;
  readonly nps: number | null;
  readonly renovacaoDia: string | null;
  readonly renovacaoNota: string;
  readonly renovacaoTom: 'danger' | 'warning' | 'neutro';
  readonly implantacao: string;
};

export type CarteiraDaRegiaoDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly totalDeClientes: number;
  readonly notaMedia: number | null;
  readonly naMeta: number;
  readonly atencao: number;
  readonly critico: number;
  readonly emImplantacao: number;
  readonly clientes: ReadonlyArray<ClienteDaRegiao>;
};

export type EpocaDoMes = 'aguas' | 'seca';

export type LinhaDeNucleo = {
  readonly id: string;
  readonly nome: string;
  readonly detalhe: string;
  readonly toneladas: ReadonlyArray<number>;
};

export type AgrupamentoDoNucleo = 'nucleo' | 'consultor' | 'cliente' | 'regiao';

export type NucleoDaRegiaoDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly janela: string;
  readonly meses: ReadonlyArray<string>;
  readonly epocas: ReadonlyArray<EpocaDoMes>;
  readonly clientesSemPlano: number;
  readonly agrupamentos: Readonly<Record<AgrupamentoDoNucleo, ReadonlyArray<LinhaDeNucleo>>>;
};
