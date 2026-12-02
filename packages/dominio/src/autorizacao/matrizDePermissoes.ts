import type { PapelNaEquipeMaxima } from './acessoACentral.ts';

export type PerfilDaFazenda = 'admin' | 'gerente' | 'capataz' | 'vaqueiro' | 'suplementador' | 'leitura';

export type PapelDaMaxima =
  'consultor_responsavel' | 'consultor_secundario' | 'gestor_regiao' | 'diretoria' | 'diretoria_tecnica';

export type PapelNaMatriz = PerfilDaFazenda | 'dono_cliente' | PapelDaMaxima;

export type Permissao = 'pode' | 'nao_pode' | 'so_nos_retiros_dele' | 'so_o_proprio_evento';

export type TipoDeAcao =
  | 'ver_a_fazenda'
  | 'lancar_distribuicao'
  | 'editar_lotacao'
  | 'publicar_lotacao'
  | 'editar_planejamento_forrageiro'
  | 'publicar_planejamento_forrageiro'
  | 'editar_pan'
  | 'publicar_pan'
  | 'ajustar_parametros_do_pasto'
  | 'ajustar_padrao_da_fazenda'
  | 'registrar_vedacao'
  | 'corrigir_categoria_do_lote'
  | 'corrigir_evento'
  | 'anular_evento'
  | 'lancar_entrada_de_estoque'
  | 'lancar_baixa_de_estoque'
  | 'lancar_batida'
  | 'completar_preco_da_entrada'
  | 'ajustar_estoque';

export type TipoDeAcaoNosPadroesMaxima = 'editar_padroes_maxima' | 'publicar_padroes_maxima';

type LinhaDaMatriz = Readonly<Record<PapelNaMatriz, Permissao>>;

const PLANEJAMENTO_DO_CONSULTOR = {
  admin: 'nao_pode',
  gerente: 'nao_pode',
  capataz: 'nao_pode',
  vaqueiro: 'nao_pode',
  suplementador: 'nao_pode',
  leitura: 'nao_pode',
  dono_cliente: 'nao_pode',
  consultor_responsavel: 'pode',
  consultor_secundario: 'pode',
  gestor_regiao: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const PUBLICACAO_DO_CONSULTOR_RESPONSAVEL = {
  ...PLANEJAMENTO_DO_CONSULTOR,
  consultor_secundario: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const ESTOQUE_DA_FAZENDA = {
  admin: 'pode',
  gerente: 'pode',
  capataz: 'nao_pode',
  vaqueiro: 'nao_pode',
  suplementador: 'pode',
  leitura: 'nao_pode',
  dono_cliente: 'pode',
  consultor_responsavel: 'nao_pode',
  consultor_secundario: 'nao_pode',
  gestor_regiao: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const VALORES_EM_REAIS_DA_FAZENDA = {
  ...ESTOQUE_DA_FAZENDA,
  suplementador: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const SO_O_ADMIN_DA_FAZENDA = {
  ...VALORES_EM_REAIS_DA_FAZENDA,
  gerente: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const SO_A_DIRETORIA_TECNICA = {
  consultor: 'nao_pode',
  gestor: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'pode',
} as const satisfies Readonly<Record<PapelNaEquipeMaxima, Permissao>>;

export const MATRIZ_PADRAO_DE_PERMISSOES = {
  ver_a_fazenda: {
    admin: 'pode',
    gerente: 'pode',
    capataz: 'pode',
    vaqueiro: 'pode',
    suplementador: 'pode',
    leitura: 'pode',
    dono_cliente: 'pode',
    consultor_responsavel: 'pode',
    consultor_secundario: 'pode',
    gestor_regiao: 'pode',
    diretoria: 'pode',
    diretoria_tecnica: 'pode',
  },
  lancar_distribuicao: {
    admin: 'pode',
    gerente: 'pode',
    capataz: 'so_nos_retiros_dele',
    vaqueiro: 'nao_pode',
    suplementador: 'pode',
    leitura: 'nao_pode',
    dono_cliente: 'pode',
    consultor_responsavel: 'nao_pode',
    consultor_secundario: 'nao_pode',
    gestor_regiao: 'nao_pode',
    diretoria: 'nao_pode',
    diretoria_tecnica: 'nao_pode',
  },
  editar_lotacao: PLANEJAMENTO_DO_CONSULTOR,
  publicar_lotacao: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_planejamento_forrageiro: PLANEJAMENTO_DO_CONSULTOR,
  publicar_planejamento_forrageiro: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_pan: PLANEJAMENTO_DO_CONSULTOR,
  publicar_pan: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  ajustar_parametros_do_pasto: PLANEJAMENTO_DO_CONSULTOR,
  ajustar_padrao_da_fazenda: PLANEJAMENTO_DO_CONSULTOR,
  registrar_vedacao: PLANEJAMENTO_DO_CONSULTOR,
  corrigir_categoria_do_lote: PLANEJAMENTO_DO_CONSULTOR,
  corrigir_evento: {
    admin: 'pode',
    gerente: 'pode',
    capataz: 'so_o_proprio_evento',
    vaqueiro: 'so_o_proprio_evento',
    suplementador: 'so_o_proprio_evento',
    leitura: 'nao_pode',
    dono_cliente: 'so_o_proprio_evento',
    consultor_responsavel: 'so_o_proprio_evento',
    consultor_secundario: 'so_o_proprio_evento',
    gestor_regiao: 'nao_pode',
    diretoria: 'nao_pode',
    diretoria_tecnica: 'nao_pode',
  },
  anular_evento: {
    admin: 'pode',
    gerente: 'nao_pode',
    capataz: 'nao_pode',
    vaqueiro: 'nao_pode',
    suplementador: 'nao_pode',
    leitura: 'nao_pode',
    dono_cliente: 'nao_pode',
    consultor_responsavel: 'nao_pode',
    consultor_secundario: 'nao_pode',
    gestor_regiao: 'nao_pode',
    diretoria: 'nao_pode',
    diretoria_tecnica: 'nao_pode',
  },
  lancar_entrada_de_estoque: ESTOQUE_DA_FAZENDA,
  lancar_baixa_de_estoque: ESTOQUE_DA_FAZENDA,
  lancar_batida: ESTOQUE_DA_FAZENDA,
  completar_preco_da_entrada: VALORES_EM_REAIS_DA_FAZENDA,
  ajustar_estoque: SO_O_ADMIN_DA_FAZENDA,
} as const satisfies Readonly<Record<TipoDeAcao, LinhaDaMatriz>>;

export const MATRIZ_DOS_PADROES_MAXIMA = {
  editar_padroes_maxima: SO_A_DIRETORIA_TECNICA,
  publicar_padroes_maxima: SO_A_DIRETORIA_TECNICA,
} as const satisfies Readonly<Record<TipoDeAcaoNosPadroesMaxima, Readonly<Record<PapelNaEquipeMaxima, Permissao>>>>;
