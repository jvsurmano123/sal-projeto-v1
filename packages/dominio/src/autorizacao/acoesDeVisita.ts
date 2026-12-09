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
