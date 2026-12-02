import type { ConclusaoDaRevisao, RegistroDaConclusaoDaRevisao } from '@central/aplicacao';
import { ErroInterno, falha, paraInstante, sucesso } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

function textoDe(resposta: object, chave: string): string {
  const valor: unknown = Reflect.get(resposta, chave);
  if (typeof valor !== 'string') throw new ErroInterno(`conclusão da revisão sem ${chave}`);
  return valor;
}

function conclusaoDoBanco(resposta: unknown): ConclusaoDaRevisao {
  if (typeof resposta !== 'object' || resposta === null) throw new ErroInterno('conclusão da revisão sem resposta');
  const situacao = textoDe(resposta, 'situacao');
  if (situacao === 'sem_importacao') return { tipo: 'sem_importacao' };
  if (situacao === 'com_pendencias') {
    const faltam: unknown = Reflect.get(resposta, 'faltam');
    if (typeof faltam !== 'number') throw new ErroInterno('conclusão da revisão sem o que falta');
    return { tipo: 'com_pendencias', faltam };
  }
  if (situacao !== 'concluida') throw new ErroInterno(`conclusão da revisão com situação desconhecida: ${situacao}`);
  return {
    tipo: 'concluida',
    revisorId: textoDe(resposta, 'revisor_id'),
    concluidaEm: paraInstante(Date.parse(textoDe(resposta, 'concluida_em'))),
  };
}

export function criarRegistroDaConclusaoDaRevisaoSupabase(cliente: ClienteDoServidor): RegistroDaConclusaoDaRevisao {
  return {
    concluirRevisao: async ({ fazendaId, revisorId, concluidaEm }) => {
      const { data, error, status } = await cliente.rpc('concluir_revisao_da_importacao', {
        p_fazenda_id: fazendaId,
        p_revisor_id: revisorId,
        p_concluida_em: new Date(concluidaEm).toISOString(),
      });
      return error === null ? sucesso(conclusaoDoBanco(data)) : falha(falhaDoSupabase(status));
    },
  };
}
