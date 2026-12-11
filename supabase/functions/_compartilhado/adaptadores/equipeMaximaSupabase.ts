import type {
  FalhaDaGravacaoDaEquipeMaxima,
  FalhaDeConexao,
  RepositorioDaEquipeMaxima,
  SessoesDoAuth,
} from '@central/aplicacao';
import { esquemaDaCarteiraLiberadaDaEquipeMaxima, type Json } from '@central/contratos';
import {
  ehPapelNaEquipeMaxima,
  falha,
  sucesso,
  type LugarNaEquipeMaxima,
  type MembroDaEquipeMaxima,
  type Resultado,
} from '@central/dominio';
import type { AmbienteDoServidor } from './ambiente.ts';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const BANIDO_PARA_SEMPRE = '876000h';
const SEM_BANIMENTO = 'none';
const STATUS_SEM_RESPOSTA = 0;

const FALHA_DA_EQUIPE_PELO_CODIGO: Readonly<Partial<Record<string, FalhaDaGravacaoDaEquipeMaxima>>> = {
  '23505': { codigo: 'chave_reutilizada' },
  '42501': { codigo: 'fora_do_alcance_na_equipe_maxima' },
  '23514': { codigo: 'registro_recusado' },
  '23503': { codigo: 'registro_recusado' },
  '40001': { codigo: 'registro_recusado' },
  P0002: { codigo: 'registro_nao_encontrado' },
};

type LinhaDoLugar = { readonly papel: string; readonly regiao_id: string | null; readonly ativo: boolean };

function lugares(linhas: ReadonlyArray<LinhaDoLugar>): ReadonlyArray<LugarNaEquipeMaxima> {
  return linhas.flatMap(({ papel, regiao_id, ativo }) =>
    ehPapelNaEquipeMaxima(papel) ? [{ papel, regiaoId: regiao_id, ativo }] : [],
  );
}

function ehJson(valor: unknown): valor is Json {
  return valor !== undefined;
}

function comandoEmJson(comando: object): Json {
  const json: unknown = JSON.parse(JSON.stringify(comando));
  return ehJson(json) ? json : null;
}

async function lerMembroDaEquipe(
  cliente: ClienteDoServidor,
  usuarioId: string,
): Promise<Resultado<MembroDaEquipeMaxima | null, FalhaDeConexao>> {
  const [usuario, equipe] = await Promise.all([
    cliente.from('usuario').select('ativo').eq('id', usuarioId).eq('tipo', 'maxima').maybeSingle(),
    cliente.from('equipe_maxima').select('papel, regiao_id, ativo').eq('usuario_id', usuarioId),
  ]);
  if (usuario.error !== null) return falha(falhaDoSupabase(usuario.status));
  if (equipe.error !== null) return falha(falhaDoSupabase(equipe.status));
  if (usuario.data === null || equipe.data.length === 0) return sucesso(null);
  return sucesso({ usuarioId, ativo: usuario.data.ativo, lugares: lugares(equipe.data) });
}

export function criarRepositorioDaEquipeMaximaSupabase(cliente: ClienteDoServidor): RepositorioDaEquipeMaxima {
  return {
    lerMembro: (usuarioId) => lerMembroDaEquipe(cliente, usuarioId),
    contarDiretoriasAtivas: async () => {
      const diretorias = await cliente
        .from('equipe_maxima')
        .select('usuario_id')
        .eq('papel', 'diretoria')
        .eq('ativo', true);
      if (diretorias.error !== null) return falha(falhaDoSupabase(diretorias.status));
      const ids = [...new Set(diretorias.data.map((linha) => linha.usuario_id))];
      if (ids.length === 0) return sucesso(0);
      const ativas = await cliente.from('usuario').select('id').in('id', ids).eq('ativo', true);
      if (ativas.error !== null) return falha(falhaDoSupabase(ativas.status));
      return sucesso(ativas.data.length);
    },
    gravar: async (pedido) => {
      const { data, error, status } = await cliente.rpc('gerir_membro_da_equipe_maxima', {
        p_chave: pedido.chave,
        p_autor_id: pedido.autorId,
        p_usuario_id: pedido.usuarioId,
        p_comando: comandoEmJson(pedido.comando),
      });
      if (error !== null) return falha(FALHA_DA_EQUIPE_PELO_CODIGO[error.code] ?? falhaDoSupabase(status));
      const lido = esquemaDaCarteiraLiberadaDaEquipeMaxima.safeParse(data);
      return lido.success ? sucesso(lido.data) : falha({ codigo: 'falha_no_servidor' });
    },
  };
}

async function banir(
  ambiente: AmbienteDoServidor,
  usuarioId: string,
  duracao: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  try {
    const resposta = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}`, {
      method: 'PUT',
      headers: {
        apikey: ambiente.chaveDeServico,
        Authorization: `Bearer ${ambiente.chaveDeServico}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ban_duration: duracao }),
    });
    await resposta.text();
    return resposta.ok ? sucesso(null) : falha(falhaDoSupabase(resposta.status));
  } catch {
    return falha(falhaDoSupabase(STATUS_SEM_RESPOSTA));
  }
}

export function criarSessoesDoAuthHttp(ambiente: AmbienteDoServidor): SessoesDoAuth {
  return {
    cortar: (usuarioId) => banir(ambiente, usuarioId, BANIDO_PARA_SEMPRE),
    devolver: (usuarioId) => banir(ambiente, usuarioId, SEM_BANIMENTO),
  };
}
