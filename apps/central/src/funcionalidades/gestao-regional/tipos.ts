export type SituacaoDaCarga = 'sobrecarga' | 'critico' | 'na_meta' | 'troca_temporaria';

export type ConsultorDaEquipe = {
  readonly id: string;
  readonly nome: string;
  readonly iniciais: string;
  readonly detalhe: string;
  readonly visitasFeitas: number;
  readonly visitasContratadas: number;
  readonly entregasEmDia: number;
  readonly entregasPrevistas: number;
  readonly alertas: number;
  readonly clientesNoVermelho: number;
  readonly horas: number;
  readonly capacidade: number;
  readonly situacao: SituacaoDaCarga;
  readonly visitasDaSemana: number;
  readonly entregasAVencer: number;
};

export type EquipeDeExemplo = {
  readonly regiao: string;
  readonly periodo: string;
  readonly clientes: number;
  readonly visitasAtrasadas: number;
  readonly entregasAlvo: number;
  readonly entregasPercentual: number;
  readonly clientesNoVermelho: number;
  readonly renovacoesEm60Dias: number;
  readonly cargaMedia: number;
  readonly consultoresAcimaDaCapacidade: number;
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
  readonly renovacaoDia: string;
  readonly renovacaoNota: string;
  readonly renovacaoTom: 'danger' | 'warning' | 'neutro';
  readonly implantacao: string;
};

export type CarteiraDaRegiaoDeExemplo = {
  readonly regiao: string;
  readonly totalDeClientes: number;
  readonly notaMedia: number;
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
  readonly regiao: string;
  readonly janela: string;
  readonly meses: ReadonlyArray<string>;
  readonly epocas: ReadonlyArray<EpocaDoMes>;
  readonly clientesSemPlano: number;
  readonly agrupamentos: Readonly<Record<AgrupamentoDoNucleo, ReadonlyArray<LinhaDeNucleo>>>;
};
