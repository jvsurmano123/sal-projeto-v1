import type { FalhaDeConexao, RepositorioDePessoasSemEmail } from '@central/aplicacao';
import { falha, sucesso, type AlcanceDaPessoaSemEmail, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

type ErroDoBanco = { readonly code: string };

type LidoDoBanco = {
  readonly usuario: { readonly ativo: boolean; readonly tipo: string } | null;
  readonly perfis: ReadonlyArray<{ readonly fazenda_id: string; readonly ativo: boolean }>;
  readonly vinculos: ReadonlyArray<{ readonly fazenda_id: string }>;
  readonly equipe: ReadonlyArray<{ readonly id: string }>;
};

function falhaDaLeitura(erro: ErroDoBanco): Resultado<never, FalhaDeConexao> {
  return falha({ codigo: erro.code === '' ? 'sem_conexao' : 'falha_no_servidor' });
}

async function lerDoBanco(
  cliente: ClienteDoServidor,
  usuarioId: string,
): Promise<Resultado<LidoDoBanco, FalhaDeConexao>> {
  const [usuario, perfis, vinculos, equipe] = await Promise.all([
    cliente.from('usuario').select('ativo, tipo').eq('id', usuarioId).maybeSingle(),
    cliente.from('usuario_fazenda').select('fazenda_id, ativo').eq('usuario_id', usuarioId),
    cliente.from('vinculo_fazenda').select('fazenda_id').eq('usuario_id', usuarioId),
    cliente.from('equipe_maxima').select('id').eq('usuario_id', usuarioId).eq('ativo', true).limit(1),
  ]);
  const erro = usuario.error ?? perfis.error ?? vinculos.error ?? equipe.error;
  if (erro !== null) return falhaDaLeitura(erro);
  return sucesso({
    usuario: usuario.data,
    perfis: perfis.data ?? [],
    vinculos: vinculos.data ?? [],
    equipe: equipe.data ?? [],
  });
}

function alcanceDoLido(lido: LidoDoBanco, fazendaId: string): AlcanceDaPessoaSemEmail {
  const ativaNestaFazenda = lido.perfis.some((perfil) => perfil.fazenda_id === fazendaId && perfil.ativo);
  const perfilEmOutra = lido.perfis.some((perfil) => perfil.fazenda_id !== fazendaId && perfil.ativo);
  const vinculoEmOutra = lido.vinculos.some((vinculo) => vinculo.fazenda_id !== fazendaId);
  return {
    ativa: lido.usuario?.ativo === true && ativaNestaFazenda,
    emOutraFazenda: perfilEmOutra || vinculoEmOutra,
    daEquipeMaxima: lido.usuario?.tipo !== 'fazenda' || lido.equipe.length > 0,
  };
}

export function lerAlcanceDaPessoaSemEmail(cliente: ClienteDoServidor): RepositorioDePessoasSemEmail['lerAlcance'] {
  return async (fazendaId, usuarioId) => {
    try {
      const lido = await lerDoBanco(cliente, usuarioId);
      return lido.ok ? sucesso(alcanceDoLido(lido.valor, fazendaId)) : lido;
    } catch {
      return falha({ codigo: 'sem_conexao' as const });
    }
  };
}
