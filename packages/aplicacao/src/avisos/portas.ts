import type { CanalDoAviso, CanaisPorTipoDeAviso, Resultado, TipoDeAviso, TipoDePessoaDoAviso } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type AvisoPendente = {
  readonly id: string;
  readonly usuarioId: string;
  readonly tipo: TipoDeAviso;
  readonly assunto: string;
  readonly ocorrencia: string;
  readonly titulo: string;
  readonly texto: string;
  readonly canais: CanaisPorTipoDeAviso;
  readonly email: string | null;
  readonly fazendaId: string | null;
  readonly tipoDaPessoa: TipoDePessoaDoAviso | null;
  readonly reservaPorEmail: boolean;
  readonly entregues: ReadonlyArray<CanalDoAviso>;
};

export type SituacaoDaEntrega = 'entregue' | 'falhou' | 'sem_cota' | 'descartado';

export type RepositorioDosAvisos = {
  readonly lerPendentes: (limite: number) => Promise<Resultado<ReadonlyArray<AvisoPendente>, FalhaDeConexao>>;
  readonly lerParaResumo: () => Promise<Resultado<ReadonlyArray<AvisoPendente>, FalhaDeConexao>>;
  readonly emailLigado: () => Promise<Resultado<boolean, FalhaDeConexao>>;
  readonly marcarEntrega: (
    avisoId: string,
    canal: CanalDoAviso,
    situacao: SituacaoDaEntrega,
  ) => Promise<Resultado<null, FalhaDeConexao>>;
  readonly marcarPushSemInscricao: (avisoId: string) => Promise<Resultado<null, FalhaDeConexao>>;
};
