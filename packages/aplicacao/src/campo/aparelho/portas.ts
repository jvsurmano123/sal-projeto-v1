import type { LancamentoDoCampo, LancamentoNaFila, PacoteDoCampo, Resultado, SituacaoNaFila } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura } from '../../compartilhado/portas.ts';

export type ErroNoEnvio = { readonly codigo: string; readonly campo: string | null };

export type ItemDaFila = LancamentoNaFila & {
  readonly fazendaId: string;
  readonly ordem: number;
  readonly erro: ErroNoEnvio | null;
  readonly enviadoEm: string | null;
};

export type NovoItemDaFila = Omit<ItemDaFila, 'ordem'>;

export type CofreDoCampo = {
  readonly lerPacote: (fazendaId: string) => Promise<PacoteDoCampo | null>;
  readonly guardarPacote: (pacote: PacoteDoCampo) => Promise<void>;
  readonly lerFila: (fazendaId: string) => Promise<ReadonlyArray<ItemDaFila>>;
  readonly enfileirar: (item: NovoItemDaFila) => Promise<void>;
  readonly marcar: (marcacoes: ReadonlyArray<MarcacaoDoItem>) => Promise<void>;
  readonly descartar: (id: string) => Promise<void>;
  readonly reabrir: (id: string, correcao?: CorrecaoDoItem) => Promise<void>;
  readonly observar: (aoMudar: () => void) => () => void;
};

export type CorrecaoDoItem = Pick<ItemDaFila, 'lancamento' | 'decisao'>;

export type MarcacaoDoItem = {
  readonly id: string;
  readonly situacao: SituacaoNaFila;
  readonly erro: ErroNoEnvio | null;
  readonly enviadoEm: string;
};

export type ResultadoDoEnvio = {
  readonly id: string;
  readonly situacao: Exclude<SituacaoNaFila, 'aguardando_envio'> | 'nao_processado';
  readonly erro: ErroNoEnvio | null;
};

export type ServidorDoCampo = {
  readonly lerPacote: (fazendaId: string) => Leitura<PacoteDoCampo>;
  readonly registrar: (
    fazendaId: string,
    lancamentos: ReadonlyArray<LancamentoDoCampo>,
  ) => Promise<Resultado<ReadonlyArray<ResultadoDoEnvio>, FalhaDeConexao>>;
};
