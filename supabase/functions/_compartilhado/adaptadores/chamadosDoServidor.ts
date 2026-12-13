import { falha, sucesso, type Resultado } from '@central/dominio';
import { lerCapturaDoChamado } from './capturaDoChamadoSupabase.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import type {
  ChamadosDoServidor,
  EntradaDaAbertura,
  EntradaDaResposta,
  FalhaDosChamados,
} from '../chamadosDoServidor.ts';

const CODIGO_DE_REGRA = '23514';
const CODIGO_SEM_PERMISSAO = '42501';
const CODIGO_SEM_REFERENCIA = '23503';
const CODIGO_REPETIDO = '23505';

type ErroDoBanco = { readonly code: string } | null;

function falhaDoBanco(
  erro: ErroDoBanco,
  id: string,
  regra: string,
): Resultado<{ readonly id: string }, FalhaDosChamados> {
  if (erro === null) return sucesso({ id });
  if (erro.code === CODIGO_SEM_PERMISSAO) return falha({ codigo: 'acao_fora_do_perfil' });
  if (erro.code === CODIGO_REPETIDO) return falha({ codigo: 'chave_reutilizada' });
  if (erro.code === CODIGO_SEM_REFERENCIA) return falha({ codigo: 'chamado_nao_encontrado' });
  if (erro.code === CODIGO_DE_REGRA) return falha({ codigo: regra });
  return falha({ codigo: 'falha_no_servidor' });
}

async function abrir(cliente: ClienteDoServidor, entrada: EntradaDaAbertura) {
  const { error } = await cliente.rpc('abrir_chamado', {
    p_chave: entrada.chave,
    p_autor_id: entrada.usuarioId,
    p_chamado_id: entrada.chamadoId,
    p_rota: entrada.rota,
    p_descricao: entrada.descricao,
    p_dados_tecnicos: entrada.dadosTecnicos,
  });
  return falhaDoBanco(error, entrada.chamadoId, 'chamado_invalido');
}

async function responder(cliente: ClienteDoServidor, entrada: EntradaDaResposta) {
  const { error } = await cliente.rpc('responder_chamado', {
    p_chave: entrada.chave,
    p_autor_id: entrada.usuarioId,
    p_chamado_id: entrada.chamadoId,
    p_resposta: entrada.resposta,
  });
  return falhaDoBanco(error, entrada.chamadoId, 'chamado_ja_respondido');
}

export function ligarChamadosDoServidor(cliente: ClienteDoServidor): ChamadosDoServidor {
  return {
    abrir: (entrada) => abrir(cliente, entrada),
    responder: (entrada) => responder(cliente, entrada),
    lerCaptura: (entrada) => lerCapturaDoChamado(cliente, entrada),
  };
}

export function comporChamados(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ChamadosDoServidor {
  return ligarChamadosDoServidor(criarClienteDoServidor(ambiente));
}
