import type { FalhaDeConexao, RepositorioDePessoasSemEmail } from '@central/aplicacao';
import { falha, sucesso, type AlcanceDaPessoaSemEmail, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

type ErroDoBanco = { readonly code: string };

function falhaDaLeitura(erro: ErroDoBanco): Resultado<never, FalhaDeConexao> {
  return falha({ codigo: erro.code === '' ? 'sem_conexao' : 'falha_no_servidor' });
}

async function lerAlcanceNoBanco(
  cliente: ClienteDoServidor,
  fazendaId: string,
  usuarioId: string,
): Promise<Resultado<AlcanceDaPessoaSemEmail, FalhaDeConexao>> {
  const [usuario, perfis, vinculos] = await Promise.all([
    cliente.from('usuario').select('ativo').eq('id', usuarioId).maybeSingle(),
    cliente.from('usuario_fazenda').select('fazenda_id, ativo').eq('usuario_id', usuarioId),
    cliente.from('vinculo_fazenda').select('fazenda_id').eq('usuario_id', usuarioId),
  ]);
  if (usuario.error !== null) return falhaDaLeitura(usuario.error);
  if (perfis.error !== null) return falhaDaLeitura(perfis.error);
  if (vinculos.error !== null) return falhaDaLeitura(vinculos.error);
  const ativaNestaFazenda = perfis.data.some((perfil) => perfil.fazenda_id === fazendaId && perfil.ativo);
  const perfilEmOutra = perfis.data.some((perfil) => perfil.fazenda_id !== fazendaId && perfil.ativo);
  const vinculoEmOutra = vinculos.data.some((vinculo) => vinculo.fazenda_id !== fazendaId);
  return sucesso({
    ativa: usuario.data?.ativo === true && ativaNestaFazenda,
    emOutraFazenda: perfilEmOutra || vinculoEmOutra,
  });
}

export function lerAlcanceDaPessoaSemEmail(cliente: ClienteDoServidor): RepositorioDePessoasSemEmail['lerAlcance'] {
  return async (fazendaId, usuarioId) => {
    try {
      return await lerAlcanceNoBanco(cliente, fazendaId, usuarioId);
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}
