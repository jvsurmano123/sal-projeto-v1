import type { PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { DONOS_DA_FAZENDA, exigirPapel, type RecusaDoComando } from '../gestao/registro.ts';
import { PERFIS_CONVIDAVEIS } from './convite.ts';
import { PERFIL_DO_ADMIN_DA_FAZENDA, podeCriarAdminDaFazenda } from './conviteDeAdmin.ts';

const PERFIS_DA_PESSOA_SEM_EMAIL: ReadonlyArray<PerfilDaFazenda> = [...PERFIS_CONVIDAVEIS, PERFIL_DO_ADMIN_DA_FAZENDA];

export type ErroDaPessoaSemEmail =
  | { readonly codigo: 'perfil_invalido' }
  | { readonly codigo: 'retiro_obrigatorio' }
  | { readonly codigo: 'retiros_nao_permitidos' };

export function podeCriarPessoaSemEmail(
  autor: UsuarioParaAutorizar,
  fazendaId: string,
  perfil?: PerfilDaFazenda,
): Resultado<null, RecusaDoComando> {
  if (perfil === PERFIL_DO_ADMIN_DA_FAZENDA) return podeCriarAdminDaFazenda(autor, fazendaId);
  const permitido = exigirPapel(autor, fazendaId, DONOS_DA_FAZENDA);
  return permitido.ok ? sucesso(null) : permitido;
}

export function conferirPerfilERetiros(
  perfil: PerfilDaFazenda,
  retiros: ReadonlyArray<string>,
): Resultado<ReadonlyArray<string>, ErroDaPessoaSemEmail> {
  if (!PERFIS_DA_PESSOA_SEM_EMAIL.includes(perfil)) {
    return falha({ codigo: 'perfil_invalido' });
  }
  if (perfil === 'capataz' && retiros.length === 0) {
    return falha({ codigo: 'retiro_obrigatorio' });
  }
  if (perfil !== 'capataz' && retiros.length > 0) {
    return falha({ codigo: 'retiros_nao_permitidos' });
  }
  return sucesso([...new Set(retiros)]);
}

export type AlcanceDaPessoaSemEmail = {
  readonly ativa: boolean;
  readonly emOutraFazenda: boolean;
  readonly daEquipeMaxima: boolean;
};

export type RecusaDaNovaSenhaProvisoria =
  | { readonly codigo: 'pessoa_inativa' }
  | { readonly codigo: 'pessoa_em_outra_fazenda' }
  | { readonly codigo: 'pessoa_da_equipe_maxima' };

export function podeGerarNovaSenhaProvisoria(
  alcance: AlcanceDaPessoaSemEmail,
): Resultado<null, RecusaDaNovaSenhaProvisoria> {
  if (alcance.daEquipeMaxima) return falha({ codigo: 'pessoa_da_equipe_maxima' });
  if (alcance.emOutraFazenda) return falha({ codigo: 'pessoa_em_outra_fazenda' });
  if (!alcance.ativa) return falha({ codigo: 'pessoa_inativa' });
  return sucesso(null);
}
