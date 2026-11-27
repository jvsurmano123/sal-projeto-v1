/**
 * Tabela única de acesso: rota → papéis que podem abrir a página.
 *
 * É usada pelo guard de rotas (`RequireRole`) e pelo menu lateral (`AppLayout`).
 * O banco continua sendo a barreira real (RLS/RPC); esta tabela evita que a
 * pessoa chegue, pela URL, a telas que não são do papel dela.
 */
import type { Profile } from '@/types';

export type Papel = Profile['role'];

export const TODOS_OS_PAPEIS: readonly Papel[] = [
  'admin',
  'controller',
  'foreman',
  'cowboy',
  'supplementer',
  'viewer',
];

const GESTAO: readonly Papel[] = ['admin', 'controller', 'foreman'];
const OPERACAO: readonly Papel[] = ['admin', 'controller', 'foreman', 'cowboy'];
const CAMPO: readonly Papel[] = ['admin', 'controller', 'foreman', 'cowboy', 'supplementer'];
const SUPLEMENTOS: readonly Papel[] = ['admin', 'controller'];
const SO_ADMIN: readonly Papel[] = ['admin'];

/**
 * Quem pode responder aprovações de transferência. Admin/controller entram porque o
 * banco manda a aprovação para os admins quando o retiro de destino não tem capataz.
 */
export const PAPEIS_APROVADORES: readonly Papel[] = GESTAO;

export function podeAprovarTransferencias(papel: Papel | null | undefined): boolean {
  return !!papel && PAPEIS_APROVADORES.includes(papel);
}

/**
 * Quem cria, edita e apaga no Plano tático (entradas e sistemas). O capataz
 * abre a página (`/plano-tatico` é GESTAO), mas só consulta. O banco (RLS)
 * aplica a mesma regra.
 */
export const PAPEIS_QUE_EDITAM_PLANO_TATICO: readonly Papel[] = ['admin', 'controller'];

export function podeEditarPlanoTatico(papel: Papel | null | undefined): boolean {
  return !!papel && PAPEIS_QUE_EDITAM_PLANO_TATICO.includes(papel);
}

/**
 * Rota → papéis. Sub-rotas herdam da rota pai (ex.: `/pastos/retiros` usa `/pastos`).
 *
 * `/` (início) é aberto a todos: quem não tem acesso ao Dashboard vê a grade de módulos.
 * `/configuracoes` é aberto a todos: a aba "Fazenda" só aparece para admin; as demais
 * pessoas editam o próprio perfil.
 * `/pendencias` é aberto a todos: cada pessoa vê os lançamentos não enviados do
 * próprio aparelho.
 */
export const PAPEIS_POR_ROTA: Readonly<Record<string, readonly Papel[]>> = {
  '/': TODOS_OS_PAPEIS,
  '/dashboard': GESTAO,
  '/pastagens-analytics': GESTAO,
  '/pastos': OPERACAO,
  '/rebanho': OPERACAO,
  '/campo': CAMPO,
  '/pronto-para-o-campo': TODOS_OS_PAPEIS,
  '/historico': GESTAO,
  '/confinamento': SO_ADMIN,
  '/plano-tatico': GESTAO,
  '/reposicao': SO_ADMIN,
  '/transferencia': OPERACAO,
  '/transferencias': GESTAO,
  '/aprovacoes': GESTAO,
  '/suplementos': SUPLEMENTOS,
  '/usuarios': SO_ADMIN,
  '/configuracoes': TODOS_OS_PAPEIS,
  '/pendencias': TODOS_OS_PAPEIS,
};

/** Papéis da rota (ou da rota pai mais próxima). Rota desconhecida → só admin. */
export function papeisDaRota(caminho: string): readonly Papel[] {
  let atual = caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho;
  while (atual) {
    const papeis = PAPEIS_POR_ROTA[atual];
    if (papeis) return papeis;
    const corte = atual.lastIndexOf('/');
    if (corte <= 0) break;
    atual = atual.slice(0, corte);
  }
  return SO_ADMIN;
}

/** O papel pode abrir a rota? */
export function podeAcessar(caminho: string, papel: Papel | null | undefined): boolean {
  if (!papel) return false;
  return papeisDaRota(caminho).includes(papel);
}
