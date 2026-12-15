import type { Resultado } from '../compartilhado/resultado.ts';
import type { ExcecoesDoUsuario, PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';

export const FAZENDA = 'fazenda-1';
export const AGORA = '2026-12-03T12:00:00.000Z';

export function daFazenda(perfil: PerfilDaFazenda, id: string = perfil): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [] }] };
}

export function daMaxima(papel: PapelDaMaxima, id: string = papel): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel, fazendaId: FAZENDA }] };
}

export function daFazendaComExcecoes(
  perfil: PerfilDaFazenda,
  excecoes: ExcecoesDoUsuario,
  id: string = `com-excecao-${perfil}`,
): UsuarioParaAutorizar {
  return {
    id,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [], excecoes }],
  };
}

export function donoDaFazenda(id = 'dono_cliente'): UsuarioParaAutorizar {
  return { id, equipeMaxima: [], vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }] };
}

export const SEM_VINCULO: UsuarioParaAutorizar = { id: 'x', equipeMaxima: [], vinculos: [] };
export const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
export const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;
