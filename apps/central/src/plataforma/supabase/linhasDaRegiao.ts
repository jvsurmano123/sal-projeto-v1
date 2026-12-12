export type LinhasDaRegiao = {
  readonly eu: string;
  readonly hoje: string;
  readonly regiaoEscolhida?: string;
  readonly equipe: ReadonlyArray<{
    readonly usuario_id: string;
    readonly papel: string;
    readonly regiao_id: string | null;
    readonly ativo: boolean;
  }>;
  readonly usuarios: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly ativo: boolean }>;
  readonly regioes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly fazendas: ReadonlyArray<{
    readonly id: string;
    readonly cliente_id: string;
    readonly regiao_id?: string | null;
  }>;
  readonly clientes: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly atribuicoes: ReadonlyArray<{
    readonly cliente_id: string;
    readonly consultor_id: string;
    readonly tipo: string;
    readonly inicio: string;
    readonly fim: string | null;
    readonly temporaria: boolean;
  }>;
  readonly contratos: ReadonlyArray<{
    readonly cliente_id: string;
    readonly versao: number;
    readonly fim: string;
    readonly situacao: string;
  }>;
  readonly visitas: ReadonlyArray<{
    readonly consultor_id: string;
    readonly dia: string;
    readonly situacao: string;
    readonly fazenda_id?: string;
  }>;
  readonly composicoes: ReadonlyArray<{ readonly fazenda_id: string; readonly cabecas: number }>;
  readonly saudes: ReadonlyArray<{
    readonly fazenda_id: string;
    readonly cliente_id: string;
    readonly situacao: string;
    readonly nota: number | null;
    readonly faixa: string;
    readonly areas: unknown;
  }>;
};
