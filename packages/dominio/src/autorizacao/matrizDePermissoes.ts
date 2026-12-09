import type { PapelNaEquipeMaxima } from './acessoACentral.ts';

export type PerfilDaFazenda = 'admin' | 'gerente' | 'capataz' | 'vaqueiro' | 'suplementador' | 'leitura';

export type PapelDaMaxima =
  'consultor_responsavel' | 'consultor_secundario' | 'gestor_regiao' | 'diretoria' | 'diretoria_tecnica' | 'suporte';

export type PapelNaMatriz = PerfilDaFazenda | 'dono_cliente' | PapelDaMaxima;

export type Permissao =
  'pode' | 'pode_com_aprovacao' | 'nao_pode' | 'so_nos_retiros_dele' | 'so_o_proprio_evento' | 'so_se_responsavel';

export type TipoDeAcao =
  | 'ver_a_fazenda'
  | 'lancar_distribuicao'
  | 'editar_lotacao'
  | 'publicar_lotacao'
  | 'editar_planejamento_forrageiro'
  | 'publicar_planejamento_forrageiro'
  | 'editar_pan'
  | 'publicar_pan'
  | 'editar_calendario_sanitario'
  | 'publicar_calendario_sanitario'
  | 'editar_tratos'
  | 'publicar_tratos'
  | 'ajustar_parametros_do_pasto'
  | 'ajustar_padrao_da_fazenda'
  | 'registrar_vedacao'
  | 'cadastrar_pasto'
  | 'corrigir_categoria_do_lote'
  | 'corrigir_evento'
  | 'anular_evento'
  | 'lancar_rebanho'
  | 'lancar_pasto_e_chuva'
  | 'dar_baixa_sanitaria'
  | 'dar_baixa_de_tratos'
  | 'transferir_entre_pastos'
  | 'transferir_no_mesmo_retiro'
  | 'comprar_vender_ou_abater'
  | 'lancar_batida'
  | 'lancar_entrada_e_baixa_de_insumo'
  | 'completar_preco_da_entrada'
  | 'ajustar_estoque'
  | 'aprovar'
  | 'ver_pbc_e_entregas'
  | 'ver_valores_em_reais'
  | 'marcar_acao_como_feita'
  | 'lancar_distribuicao_retroativa'
  | 'configurar_cocho'
  | 'visitar_fazenda';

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
  suporte: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const PUBLICACAO_DO_CONSULTOR_RESPONSAVEL = {
  ...PLANEJAMENTO_DO_CONSULTOR,
  consultor_secundario: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const SO_A_DIRETORIA_TECNICA = {
  consultor: 'nao_pode',
  gestor: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'pode',
  suporte: 'nao_pode',
} as const satisfies Readonly<Record<PapelNaEquipeMaxima, Permissao>>;

const SO_A_FAZENDA = {
  admin: 'nao_pode',
  gerente: 'nao_pode',
  capataz: 'nao_pode',
  vaqueiro: 'nao_pode',
  suplementador: 'nao_pode',
  leitura: 'nao_pode',
  dono_cliente: 'pode',
  consultor_responsavel: 'nao_pode',
  consultor_secundario: 'nao_pode',
  gestor_regiao: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'nao_pode',
  suporte: 'nao_pode',
} as const satisfies LinhaDaMatriz;

const LANCAMENTO_DO_CAMPO = {
  ...SO_A_FAZENDA,
  admin: 'pode',
  gerente: 'pode',
  capataz: 'so_nos_retiros_dele',
  vaqueiro: 'pode',
} as const satisfies LinhaDaMatriz;

const SUPLEMENTO_E_INSUMO = {
  ...SO_A_FAZENDA,
  admin: 'pode',
  gerente: 'pode',
  suplementador: 'pode',
} as const satisfies LinhaDaMatriz;

const TODA_A_MAXIMA = {
  consultor_responsavel: 'pode',
  consultor_secundario: 'pode',
  gestor_regiao: 'pode',
  diretoria: 'pode',
  diretoria_tecnica: 'pode',
  suporte: 'nao_pode',
} as const;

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
    suporte: 'nao_pode',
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
    suporte: 'nao_pode',
  },
  editar_lotacao: PLANEJAMENTO_DO_CONSULTOR,
  publicar_lotacao: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_planejamento_forrageiro: PLANEJAMENTO_DO_CONSULTOR,
  publicar_planejamento_forrageiro: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_pan: PLANEJAMENTO_DO_CONSULTOR,
  publicar_pan: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_calendario_sanitario: PLANEJAMENTO_DO_CONSULTOR,
  publicar_calendario_sanitario: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  editar_tratos: PLANEJAMENTO_DO_CONSULTOR,
  publicar_tratos: PUBLICACAO_DO_CONSULTOR_RESPONSAVEL,
  ajustar_parametros_do_pasto: PLANEJAMENTO_DO_CONSULTOR,
  ajustar_padrao_da_fazenda: PLANEJAMENTO_DO_CONSULTOR,
  registrar_vedacao: PLANEJAMENTO_DO_CONSULTOR,
  cadastrar_pasto: PLANEJAMENTO_DO_CONSULTOR,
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
    suporte: 'nao_pode',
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
    suporte: 'nao_pode',
  },
  lancar_rebanho: LANCAMENTO_DO_CAMPO,
  lancar_pasto_e_chuva: LANCAMENTO_DO_CAMPO,
  dar_baixa_sanitaria: LANCAMENTO_DO_CAMPO,
  dar_baixa_de_tratos: { ...LANCAMENTO_DO_CAMPO, vaqueiro: 'nao_pode' },
  transferir_entre_pastos: {
    ...SO_A_FAZENDA,
    admin: 'pode',
    gerente: 'pode_com_aprovacao',
    capataz: 'pode_com_aprovacao',
    vaqueiro: 'pode_com_aprovacao',
  },
  transferir_no_mesmo_retiro: {
    ...SO_A_FAZENDA,
    admin: 'pode',
    gerente: 'pode',
    capataz: 'pode',
    vaqueiro: 'pode',
  },
  comprar_vender_ou_abater: {
    ...SO_A_FAZENDA,
    admin: 'pode',
    gerente: 'pode_com_aprovacao',
    capataz: 'pode_com_aprovacao',
  },
  lancar_batida: SUPLEMENTO_E_INSUMO,
  lancar_entrada_e_baixa_de_insumo: SUPLEMENTO_E_INSUMO,
  completar_preco_da_entrada: { ...SUPLEMENTO_E_INSUMO, suplementador: 'nao_pode' },
  ajustar_estoque: { ...SO_A_FAZENDA, admin: 'pode', gerente: 'pode_com_aprovacao' },
  aprovar: { ...SO_A_FAZENDA, admin: 'pode', gerente: 'pode' },
  ver_pbc_e_entregas: { ...SO_A_FAZENDA, ...TODA_A_MAXIMA, admin: 'pode', gerente: 'pode', leitura: 'pode' },
  ver_valores_em_reais: { ...SO_A_FAZENDA, ...TODA_A_MAXIMA, admin: 'pode', gerente: 'pode' },
  marcar_acao_como_feita: {
    ...SO_A_FAZENDA,
    admin: 'pode',
    gerente: 'pode',
    capataz: 'so_se_responsavel',
    vaqueiro: 'so_se_responsavel',
    suplementador: 'so_se_responsavel',
    consultor_responsavel: 'so_se_responsavel',
    consultor_secundario: 'so_se_responsavel',
  },
  lancar_distribuicao_retroativa: { ...SO_A_FAZENDA, admin: 'pode', dono_cliente: 'nao_pode' },
  configurar_cocho: {
    ...PLANEJAMENTO_DO_CONSULTOR,
    admin: 'pode',
    gerente: 'pode',
  },
  visitar_fazenda: {
    admin: 'nao_pode',
    gerente: 'nao_pode',
    capataz: 'nao_pode',
    vaqueiro: 'nao_pode',
    suplementador: 'nao_pode',
    leitura: 'nao_pode',
    dono_cliente: 'nao_pode',
    consultor_responsavel: 'pode',
    consultor_secundario: 'pode',
    gestor_regiao: 'pode',
    diretoria: 'pode',
    diretoria_tecnica: 'pode',
    suporte: 'nao_pode',
  },
} as const satisfies Readonly<Record<TipoDeAcao, LinhaDaMatriz>>;

export const MATRIZ_DOS_PADROES_MAXIMA = {
  editar_padroes_maxima: SO_A_DIRETORIA_TECNICA,
  publicar_padroes_maxima: SO_A_DIRETORIA_TECNICA,
} as const satisfies Readonly<Record<TipoDeAcaoNosPadroesMaxima, Readonly<Record<PapelNaEquipeMaxima, Permissao>>>>;
