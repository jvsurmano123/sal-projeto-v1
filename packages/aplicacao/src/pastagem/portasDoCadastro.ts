import type {
  AjusteLocalDoPasto,
  CategoriaAnimal,
  CategoriaDoLote,
  ErroDaInativacaoDosPastos,
  ErroDoCadastroDoPasto,
  Fracao,
  Hectares,
  Instante,
  Resultado,
  PadraoDoPasto,
  Vedacao,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type PastoDoCadastro = {
  readonly id: string;
  readonly areaFormada: Hectares;
  readonly fracaoDeProducaoEfetiva: Fracao;
};

export type ParametrosDoPastoAjustados = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly forrageiraId: string;
  readonly fracaoDaAreaEfetiva: Fracao;
  readonly ajuste: AjusteLocalDoPasto | null;
  readonly autorId: string;
  readonly ajustadoEm: Instante;
};

export type MotivoDaVedacao = 'vedacao' | 'reforma';

export type VedacaoDoPasto = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly vedacao: Vedacao;
  readonly motivo: MotivoDaVedacao;
  readonly autorId: string;
  readonly registradaEm: Instante;
};

export type SituacaoDaRevisaoDeCategoria = 'pendente' | 'fechada' | 'sem_revisao';

export type LoteParaRevisar = {
  readonly id: string;
  readonly categoria: CategoriaDoLote;
  readonly revisaoDaImportacao: SituacaoDaRevisaoDeCategoria;
};

export type CategoriaRevisada = {
  readonly fazendaId: string;
  readonly loteId: string;
  readonly categoria: CategoriaAnimal;
  readonly revisorId: string;
  readonly revisadaEm: Instante;
};

export type ChaveReutilizada = { readonly codigo: 'chave_reutilizada' };

export type VedacaoSobreposta = { readonly codigo: 'vedacao_sobreposta'; readonly pastoId: string };

export type Gravacao<T, Recusa = never> = Promise<Resultado<T, FalhaDeConexao | ChaveReutilizada | Recusa>>;

export type RepositorioDeCadastroDoNucleo = {
  readonly lerPasto: (fazendaId: string, pastoId: string) => Leitura<PastoDoCadastro | null>;
  readonly guardarParametrosDoPasto: (parametros: ParametrosDoPastoAjustados) => Gravacao<ParametrosDoPastoAjustados>;
  readonly guardarVedacao: (vedacao: VedacaoDoPasto) => Gravacao<VedacaoDoPasto, VedacaoSobreposta>;
  readonly lerLoteParaRevisar: (fazendaId: string, loteId: string) => Leitura<LoteParaRevisar | null>;
  readonly guardarCategoriaRevisada: (revisada: CategoriaRevisada) => Gravacao<CategoriaRevisada>;
};

export type LeitorDoPadraoDoPasto = {
  readonly lerPadraoDoPasto: (fazendaId: string, forrageiraId: string) => Leitura<PadraoDoPasto | null>;
};

export type PastoGuardado = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: Hectares;
  readonly areaCalculada: Hectares | null;
  readonly valeACalculada: boolean;
  readonly autorId: string;
  readonly registradoEm: Instante;
};

export type InativacaoDePastos = {
  readonly fazendaId: string;
  readonly pastoIds: ReadonlyArray<string>;
  readonly autorId: string;
  readonly inativadosEm: Instante;
};

export type RecusaAoGuardarPasto = Extract<
  ErroDoCadastroDoPasto,
  { readonly codigo: 'nome_do_pasto_repetido' | 'retiro_desconhecido' }
>;

export type RecusaAoInativarPastos = Extract<ErroDaInativacaoDosPastos, { readonly codigo: 'pasto_com_animais' }>;

export type RepositorioDePastos = {
  readonly guardarPasto: (pasto: PastoGuardado) => Gravacao<PastoGuardado, RecusaAoGuardarPasto>;
  readonly inativarPastos: (inativacao: InativacaoDePastos) => Gravacao<InativacaoDePastos, RecusaAoInativarPastos>;
};
