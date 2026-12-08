import type { AutoresDoCampo } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerAutorComAtivo } from './leitorDoUsuarioSupabase.ts';

function lerAutor(cliente: ClienteDoServidor): AutoresDoCampo['lerAutor'] {
  return async (usuarioId) => {
    try {
      return sucesso(await lerAutorComAtivo(cliente, usuarioId));
    } catch {
      return falha({ codigo: 'falha_no_servidor' });
    }
  };
}

function lerParDoAparelho(cliente: ClienteDoServidor): AutoresDoCampo['lerParDoAparelho'] {
  return async ({ aparelhoId, usuarioId, fazendaId }) => {
    const { data, error, status } = await cliente
      .from('aparelho_da_pessoa')
      .select('registrado_em, segredo_hash')
      .match({ aparelho_id: aparelhoId, usuario_id: usuarioId, fazenda_id: fazendaId })
      .maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(
      data === null
        ? null
        : { registradoEm: new Date(data.registrado_em).toISOString(), segredoHash: data.segredo_hash },
    );
  };
}

function registrarAparelho(cliente: ClienteDoServidor): AutoresDoCampo['registrarAparelho'] {
  return async ({ aparelhoId, usuarioId, segredoHash }) => {
    const { data, error, status } = await cliente.rpc('registrar_aparelho_da_pessoa', {
      p_aparelho_id: aparelhoId,
      p_usuario_id: usuarioId,
      p_segredo_hash: segredoHash,
    });
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(typeof data === 'number' ? data : 0);
  };
}

export function criarAutoresDoCampoSupabase(cliente: ClienteDoServidor): AutoresDoCampo {
  return {
    lerAutor: lerAutor(cliente),
    lerParDoAparelho: lerParDoAparelho(cliente),
    registrarAparelho: registrarAparelho(cliente),
  };
}
