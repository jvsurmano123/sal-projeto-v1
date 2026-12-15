import type { PapelNaEquipeMaxima } from './acessoACentral.ts';
import type { PapelNaMatriz, Permissao } from './papeisDaMatriz.ts';

export type LinhaDaMatriz = Readonly<Record<PapelNaMatriz, Permissao>>;

export const PLANEJAMENTO_DO_CONSULTOR = {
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

export const PUBLICACAO_DO_CONSULTOR_RESPONSAVEL = {
  ...PLANEJAMENTO_DO_CONSULTOR,
  consultor_secundario: 'nao_pode',
} as const satisfies LinhaDaMatriz;

export const SO_A_DIRETORIA_TECNICA = {
  consultor: 'nao_pode',
  gestor: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'pode',
  suporte: 'nao_pode',
} as const satisfies Readonly<Record<PapelNaEquipeMaxima, Permissao>>;

export const SO_A_FAZENDA = {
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

export const LANCAMENTO_DO_CAMPO = {
  ...SO_A_FAZENDA,
  admin: 'pode',
  gerente: 'pode',
  capataz: 'so_nos_retiros_dele',
  vaqueiro: 'pode',
} as const satisfies LinhaDaMatriz;

export const SUPLEMENTO_E_INSUMO = {
  ...SO_A_FAZENDA,
  admin: 'pode',
  gerente: 'pode',
  suplementador: 'pode',
} as const satisfies LinhaDaMatriz;

export const TODA_A_MAXIMA = {
  consultor_responsavel: 'pode',
  consultor_secundario: 'pode',
  gestor_regiao: 'pode',
  diretoria: 'pode',
  diretoria_tecnica: 'pode',
  suporte: 'nao_pode',
} as const;

export const CONFIRMACAO_NO_CAMPO = {
  ...SO_A_FAZENDA,
  dono_cliente: 'nao_pode',
  gerente: 'pode',
  capataz: 'pode',
} as const satisfies LinhaDaMatriz;
