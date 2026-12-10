import type { LeitorDoCadastroDaPastagem, RepositorioDePastos } from '@central/aplicacao';
import { ErroInterno, falha, paraInstante, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const NOME_JA_USADO = '23P01';
const RETIRO_DE_OUTRA_FAZENDA = '23503';
const PASTO_COM_LOTE = '23514';

export function criarLeitorDosRetirosSupabase(
  cliente: ClienteDoServidor,
): Pick<LeitorDoCadastroDaPastagem, 'lerRetiros'> {
  return {
    lerRetiros: async (fazendaId) => {
      const { data, error } = await cliente
        .from('retiro')
        .select('id, nome')
        .eq('fazenda_id', fazendaId)
        .eq('ativo', true)
        .order('nome');
      if (error !== null) throw new ErroInterno('falha ao ler os retiros da fazenda');
      return data;
    },
  };
}

function guardarPasto(cliente: ClienteDoServidor, modo: 'cadastrar' | 'alterar'): RepositorioDePastos['guardarPasto'] {
  return async (pasto) => {
    const { data, error, status } = await cliente.rpc('guardar_pasto_com_area', {
      p_pasto_id: pasto.pastoId,
      p_fazenda_id: pasto.fazendaId,
      p_retiro_id: pasto.retiroId,
      p_nome: pasto.nome,
      p_area_ha: pasto.areaFormada,
      p_area_calculada_ha: pasto.areaCalculada ?? 0,
      p_vale_a_calculada: pasto.valeACalculada,
      p_novo: modo === 'cadastrar',
      p_autor_id: pasto.autorId,
    });
    if (error === null) return sucesso({ ...pasto, registradoEm: paraInstante(Date.parse(data)) });
    if (error.code === NOME_JA_USADO) return falha({ codigo: 'nome_do_pasto_repetido', nome: pasto.nome });
    if (error.code === RETIRO_DE_OUTRA_FAZENDA)
      return falha({ codigo: 'retiro_desconhecido', retiroId: pasto.retiroId });
    if (error.code === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return falha({ codigo: 'chave_reutilizada' });
    return falha(falhaDoSupabase(status));
  };
}

function inativarPastos(cliente: ClienteDoServidor): RepositorioDePastos['inativarPastos'] {
  return async (inativacao) => {
    const { data, error, status } = await cliente.rpc('inativar_pastos', {
      p_fazenda_id: inativacao.fazendaId,
      p_pasto_ids: [...inativacao.pastoIds],
      p_autor_id: inativacao.autorId,
    });
    if (error === null) return sucesso({ ...inativacao, inativadosEm: paraInstante(Date.parse(data)) });
    return falha(error.code === PASTO_COM_LOTE ? { codigo: 'pasto_com_animais', pastos: [] } : falhaDoSupabase(status));
  };
}

export function criarRepositorioDePastosSupabase(
  cliente: ClienteDoServidor,
  modo: 'cadastrar' | 'alterar',
): RepositorioDePastos {
  return { guardarPasto: guardarPasto(cliente, modo), inativarPastos: inativarPastos(cliente) };
}
