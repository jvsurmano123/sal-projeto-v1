import type {
  EntregaRecebidaDaTelaDeVisao,
  NotaDoIndicadorDaTelaDeVisao,
  PastoDaTelaDePastagem,
  TomDaTelaDeVisao,
} from '../pagina-do-cliente/index.ts';
import type { PeriodoDaLinhaDeBaseDoPbc } from '@central/dominio';

export type ComparacaoDoPbc = {
  readonly rotulo: string;
  readonly antes: number;
  readonly agora: number;
  readonly unidade: string;
  readonly casas: number;
};

export type LinhaDeBaseDoPbc = {
  readonly periodo: PeriodoDaLinhaDeBaseDoPbc;
  readonly comparacoes: ReadonlyArray<ComparacaoDoPbc>;
};

export type CategoriaDoPbc = { readonly nome: string; readonly cabecas: number };

export type LeituraDoPbc = {
  readonly hojeIso: string;
  readonly fazenda: string;
  readonly cliente: string;
  readonly consultora: string;
  readonly pastos: ReadonlyArray<PastoDaTelaDePastagem>;
  readonly rebanho: {
    readonly cabecas: number;
    readonly ua: number;
    readonly lotes: number;
    readonly semPesagem: number;
    readonly categorias: ReadonlyArray<CategoriaDoPbc>;
  };
  readonly gmd: number | null;
  readonly mortalidade: { readonly valor: number; readonly base: number } | null;
  readonly consumo: { readonly real: number; readonly alvo: number } | null;
  readonly custo: { readonly real: number; readonly planejado: number; readonly total: number } | null;
  readonly suplementoKg: number;
  readonly demandaDaSemanaKg: number | null;
  readonly chuva: { readonly mm: number; readonly media: number | null } | null;
  readonly acoes: {
    readonly abertas: number;
    readonly vencidas: number;
    readonly feitas: number;
    readonly total: number;
  };
  readonly alertasCriticos: number;
  readonly entregas: ReadonlyArray<EntregaRecebidaDaTelaDeVisao>;
  readonly indice: ReadonlyArray<{ readonly rotulo: string; readonly percentual: number }>;
  readonly metas: ReadonlyArray<{ readonly rotulo: string; readonly valor: string; readonly tom: TomDaTelaDeVisao }>;
  readonly abates: number;
  readonly arrobas: number;
  readonly notas: ReadonlyArray<NotaDoIndicadorDaTelaDeVisao>;
  readonly linhaDeBase: LinhaDeBaseDoPbc;
};
