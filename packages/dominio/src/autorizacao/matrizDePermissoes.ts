export type PerfilDaFazenda = 'admin' | 'gerente' | 'capataz' | 'vaqueiro' | 'suplementador' | 'leitura';

export type PapelDaMaxima =
  'consultor_responsavel' | 'consultor_secundario' | 'gestor_regiao' | 'diretoria' | 'diretoria_tecnica';

export type PapelNaMatriz = PerfilDaFazenda | 'dono_cliente' | PapelDaMaxima;

export type Permissao = 'pode' | 'nao_pode' | 'so_nos_retiros_dele';

export type TipoDeAcao = 'ver_a_fazenda' | 'lancar_distribuicao';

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
} as const satisfies Readonly<Record<TipoDeAcao, Readonly<Record<PapelNaMatriz, Permissao>>>>;
