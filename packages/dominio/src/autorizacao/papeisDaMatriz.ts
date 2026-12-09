import type { PerfilDaFazenda } from './perfilDaFazenda.ts';

export type PapelDaMaxima =
  | 'consultor_responsavel'
  | 'consultor_secundario'
  | 'gestor_regiao'
  | 'diretoria'
  | 'diretoria_tecnica'
  | 'suporte';

export type PapelNaMatriz = PerfilDaFazenda | 'dono_cliente' | PapelDaMaxima;

export type Permissao =
  | 'pode'
  | 'pode_com_aprovacao'
  | 'nao_pode'
  | 'so_nos_retiros_dele'
  | 'so_o_proprio_evento'
  | 'so_se_responsavel';
