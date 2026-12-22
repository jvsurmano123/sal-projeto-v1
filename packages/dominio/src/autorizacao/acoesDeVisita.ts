import type { PapelNaMatriz, Permissao } from './papeisDaMatriz.ts';

export const VISITAR_FAZENDA: Readonly<Record<PapelNaMatriz, Permissao>> = {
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
};

export const VALIDAR_ACAO = {
  ...VISITAR_FAZENDA,
  gestor_regiao: 'nao_pode',
  diretoria: 'nao_pode',
  diretoria_tecnica: 'nao_pode',
} as const satisfies Readonly<Record<PapelNaMatriz, Permissao>>;

export const ESCREVER_RELATORIO_DA_VISITA = {
  ...VISITAR_FAZENDA,
  consultor_secundario: 'so_se_responsavel',
  gestor_regiao: 'so_se_responsavel',
  diretoria: 'so_se_responsavel',
  diretoria_tecnica: 'so_se_responsavel',
} as const satisfies Readonly<Record<PapelNaMatriz, Permissao>>;

export const ENTREGAR_RELATORIO_DA_VISITA = {
  ...VISITAR_FAZENDA,
  consultor_secundario: 'nao_pode',
} as const satisfies Readonly<Record<PapelNaMatriz, Permissao>>;
