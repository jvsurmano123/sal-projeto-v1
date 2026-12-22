import type { SexoDoAnimal } from './pacoteDoCampo.ts';
import type { PayloadsDaVisita } from './payloadsDaVisita.ts';

export const VERSAO_DA_REGRA_DO_CAMPO = '2';

export const VERSAO_DO_PAYLOAD_DO_CAMPO = 3;

export type DetalhesDaDistribuicao = {
  readonly cochoRuim: boolean;
  readonly reservatorio: { readonly sacosAntes: number; readonly sacosColocados: number } | null;
  readonly observacao: string | null;
  readonly local: { readonly latitude: number; readonly longitude: number; readonly precisaoEmMetros: number } | null;
};

export type LinhaQueSai = { readonly composicaoId: string; readonly cabecas: number };

export type LinhaQueEntra = {
  readonly categoriaId: string;
  readonly sexo: SexoDoAnimal;
  readonly era: string;
  readonly racaId: string | null;
  readonly racaFazendaId: string | null;
  readonly cabecas: number;
  readonly pesoMedioKg: number | null;
};

export type DestinoDaTransferencia = {
  readonly pastoId: string;
  readonly juntarComLoteId: string | null;
  readonly novoNome: string | null;
  readonly linhas: ReadonlyArray<LinhaQueSai>;
};

export type PayloadsDoCampo = {
  readonly distribuicao: {
    readonly cochoId: string;
    readonly loteId: string;
    readonly suplementoId: string;
    readonly sacos: number;
    readonly instrucaoSacos: number | null;
    readonly modo: 'hoje' | 'retroativo';
    readonly detalhes: DetalhesDaDistribuicao;
    readonly corrigeLancamentoId?: string | undefined;
  };
  readonly batida: {
    readonly suplementoId: string;
    readonly formulaVersaoId: string;
    readonly sacos: number;
    readonly extras: ReadonlyArray<{ readonly insumoId: string; readonly quilos: number }>;
    readonly observacao: string | null;
  };
  readonly estoque_entrada: {
    readonly insumoId: string;
    readonly embalagemId: string | null;
    readonly embalagens: number;
    readonly observacao: string | null;
  };
  readonly estoque_baixa: {
    readonly itens: ReadonlyArray<{ readonly insumoId: string; readonly quilos: number }>;
    readonly motivo: string;
  };
  readonly estoque_ajuste: {
    readonly insumoId: string;
    readonly quilosContados: number;
    readonly saldoNaContagem: number;
    readonly motivo: string;
  };
  readonly nascimento: {
    readonly loteId: string;
    readonly linhas: ReadonlyArray<{
      readonly sexo: SexoDoAnimal;
      readonly racaId: string | null;
      readonly racaFazendaId: string | null;
      readonly cabecas: number;
    }>;
    readonly observacao: string | null;
  };
  readonly morte: {
    readonly loteId: string;
    readonly composicaoId: string;
    readonly cabecas: number;
    readonly causaId: string;
    readonly descricao: string | null;
    readonly observacao: string | null;
  };
  readonly pesagem: {
    readonly loteId: string;
    readonly linhas: ReadonlyArray<{
      readonly composicaoId: string;
      readonly pesoMedioKg: number;
      readonly animaisPesados: number;
    }>;
  };
  readonly desmama: {
    readonly loteId: string;
    readonly loteDestinoId: string | null;
    readonly novoNome?: string | null | undefined;
    readonly linhas: ReadonlyArray<LinhaQueSai & { readonly categoriaParaId: string }>;
  };
  readonly mudanca_categoria: {
    readonly loteId: string;
    readonly linhas: ReadonlyArray<LinhaQueSai & { readonly categoriaParaId: string }>;
  };
  readonly transferencia: {
    readonly loteId: string;
    readonly destinos: ReadonlyArray<DestinoDaTransferencia>;
  };
  readonly compra: {
    readonly loteId: string | null;
    readonly novoNome: string | null;
    readonly pastoId: string;
    readonly linhas: ReadonlyArray<LinhaQueEntra>;
    readonly gta: string | null;
  };
  readonly venda: {
    readonly loteId: string;
    readonly linhas: ReadonlyArray<LinhaQueSai>;
    readonly pesoVivoKg: number | null;
    readonly gta: string | null;
  };
  readonly abate: {
    readonly loteId: string;
    readonly linhas: ReadonlyArray<LinhaQueSai>;
    readonly pesoVivoKg: number;
    readonly pesoCarcacaKg: number;
    readonly gta: string | null;
  };
  readonly avaliacao_pasto: {
    readonly pastoId: string;
    readonly condicao: 'boa' | 'regular' | 'ruim';
    readonly capim?: string | null | undefined;
    readonly alturaCm: number | null;
    readonly infestacao: number;
    readonly tipoInvasoras?: string | null | undefined;
    readonly areaInvasorasPct?: number | null | undefined;
    readonly soloExpostoPct: number | null;
    readonly invasoras: string | null;
    readonly perfilInvasoras: 'alta' | 'media' | 'baixa' | null;
    readonly cupins: 'nenhum' | 'pouco' | 'muito';
    readonly erosao: 'nenhuma' | 'pouca' | 'muita';
    readonly cerca: 'boa' | 'regular' | 'ruim';
    readonly cocho: 'bom' | 'regular' | 'ruim';
    readonly aguada: 'boa' | 'regular' | 'ruim';
    readonly agricultura: string | null;
    readonly observacao: string | null;
  };
  readonly chuva: {
    readonly retiroId: string;
    readonly leituras: ReadonlyArray<{ readonly pluviometroId: string; readonly milimetros: number }>;
  };
  readonly vedacao: {
    readonly pastoId: string;
    readonly inicio: string;
    readonly fim: string;
    readonly motivo: 'vedacao' | 'reforma' | 'outro';
    readonly motivoOutro?: string | null | undefined;
    readonly realizado?: true | undefined;
  };
  readonly aplicacao_sanitaria: { readonly itemId: string; readonly loteId: string; readonly cabecas: number };
  readonly trato_executado: {
    readonly operacaoId: string;
    readonly pastoId: string;
    readonly areaFeitaHa: number;
    readonly quantidadeKg: number;
  };
  readonly acao_feita: { readonly acaoId: string; readonly observacao: string | null };
  readonly acao_comentada: { readonly acaoId: string; readonly texto: string };
} & PayloadsDaVisita;

export type TipoDeLancamento = keyof PayloadsDoCampo;

export type FatoDoTipo<T extends TipoDeLancamento> = { readonly tipo: T; readonly payload: PayloadsDoCampo[T] };

export type FatoDoCampo = { [T in TipoDeLancamento]: FatoDoTipo<T> }[TipoDeLancamento];

export type EnvelopeDoLancamento = {
  readonly id: string;
  readonly fazendaId: string;
  readonly diaFato: string;
  readonly registradoEm: string;
  readonly payloadVersao: typeof VERSAO_DO_PAYLOAD_DO_CAMPO;
  readonly regraVersao: string;
  readonly versoesConhecidas: Readonly<Record<string, number>>;
  readonly autorId?: string | undefined;
  readonly corrigeEventoId?: string | undefined;
};

export type LancamentoDoCampo = EnvelopeDoLancamento & FatoDoCampo;

export type ErroDoCampo = { readonly codigo: CodigoDoErroDoCampo; readonly campo?: string; readonly limite?: number };

export type CodigoDoErroDoCampo =
  | 'acao_nao_encontrada'
  | 'acao_ja_feita'
  | 'acao_ja_validada'
  | 'acao_nao_feita'
  | 'altura_invalida'
  | 'area_maior_que_o_pasto'
  | 'cabecas_acima_do_lote'
  | 'cabecas_acima_do_que_falta'
  | 'cabecas_invalidas'
  | 'categoria_nao_encontrada'
  | 'causa_nao_encontrada'
  | 'cocho_nao_encontrado'
  | 'descricao_obrigatoria'
  | 'destino_invalido'
  | 'dia_invalido'
  | 'dia_no_futuro'
  | 'embalagem_nao_encontrada'
  | 'formula_nao_vigente'
  | 'infestacao_invalida'
  | 'insumo_nao_encontrado'
  | 'item_nao_encontrado'
  | 'linha_nao_encontrada'
  | 'lote_a_caminho'
  | 'lancamento_anterior_diferente'
  | 'lancamento_anterior_nao_encontrado'
  | 'lote_nao_encontrado'
  | 'milimetros_invalidos'
  | 'motivo_obrigatorio'
  | 'nome_obrigatorio'
  | 'operacao_nao_encontrada'
  | 'pasto_nao_encontrado'
  | 'peso_invalido'
  | 'pluviometro_nao_encontrado'
  | 'produto_pronto_insuficiente'
  | 'quantidade_invalida'
  | 'raca_nao_encontrada'
  | 'retiro_nao_encontrado'
  | 'retroativo_sem_dia_passado'
  | 'dia_fora_de_hoje'
  | 'sacos_invalidos'
  | 'saldo_insuficiente'
  | 'sem_itens'
  | 'sem_peso_do_saco'
  | 'sem_vedacao_planejada'
  | 'fora_da_vedacao_planejada'
  | 'sexo_nao_confere'
  | 'soma_nao_fecha'
  | 'suplemento_nao_encontrado'
  | 'texto_obrigatorio'
  | 'vedacao_sobreposta'
  | 'fim_antes_do_inicio';
