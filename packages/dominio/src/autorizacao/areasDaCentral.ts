import type { PermissaoDaFazenda } from '../gestao/equipe.ts';
import type { PapelNaEquipeMaxima } from './acessoACentral.ts';
import type { PerfilDaFazenda } from './matrizDePermissoes.ts';

export type AreaDaMaxima = 'rotina' | 'gestao' | 'diretoria' | 'padroes' | 'suporte';

const AREAS_DO_PAPEL = {
  consultor: ['rotina'],
  gestor: ['rotina', 'gestao'],
  diretoria: ['rotina', 'gestao', 'diretoria'],
  diretoria_tecnica: ['rotina', 'gestao', 'diretoria', 'padroes'],
  suporte: ['suporte'],
} as const satisfies Readonly<Record<PapelNaEquipeMaxima, ReadonlyArray<AreaDaMaxima>>>;

export function podeAbrirArea(papeis: ReadonlyArray<PapelNaEquipeMaxima>, area: AreaDaMaxima): boolean {
  return papeis.some((papel) => AREAS_DO_PAPEL[papel].some((permitida) => permitida === area));
}

export type PapelDaPessoaNaFazenda = PerfilDaFazenda | 'dono_cliente';

export type AreaDaFazenda = 'painel' | 'valores' | 'aprovacoes' | 'equipe' | 'campo' | 'configuracoes' | 'pbc';

const TODAS_AS_AREAS = ['painel', 'valores', 'equipe', 'campo', 'configuracoes'] as const;

const SO_O_CAMPO = ['campo'] as const;

const AREAS_DO_PERFIL = {
  dono_cliente: TODAS_AS_AREAS,
  admin: TODAS_AS_AREAS,
  gerente: ['painel', 'valores', 'campo'],
  capataz: SO_O_CAMPO,
  vaqueiro: SO_O_CAMPO,
  suplementador: SO_O_CAMPO,
  leitura: ['painel'],
} as const satisfies Readonly<Record<PapelDaPessoaNaFazenda, ReadonlyArray<AreaDaFazenda>>>;

export function podeAbrirAreaDaFazenda(papel: PapelDaPessoaNaFazenda, area: AreaDaFazenda): boolean {
  return AREAS_DO_PERFIL[papel].some((permitida) => permitida === area);
}

export type PessoaNaCascaDaFazenda = {
  readonly papel: PapelDaPessoaNaFazenda;
  readonly permissoes: ReadonlyArray<PermissaoDaFazenda>;
};

const PERMISSAO_DA_AREA: Partial<Readonly<Record<AreaDaFazenda, PermissaoDaFazenda>>> = {
  pbc: 'ver_pbc',
  aprovacoes: 'aprovar',
};

export function areaDaFazendaLiberada(pessoa: PessoaNaCascaDaFazenda, area: AreaDaFazenda): boolean {
  const permissao = PERMISSAO_DA_AREA[area];
  return permissao === undefined ? podeAbrirAreaDaFazenda(pessoa.papel, area) : pessoa.permissoes.includes(permissao);
}
