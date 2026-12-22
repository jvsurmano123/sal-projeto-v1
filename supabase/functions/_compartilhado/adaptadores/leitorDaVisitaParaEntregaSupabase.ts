import type { ChaveDaVisitaParaEntrega, LeitorDaVisitaParaEntrega, VisitaLidaParaEntrega } from '@central/aplicacao';
import { esquemaDaLinhaDaVisita } from '@central/contratos';
import { criarDiaDaFazenda, ErroInterno, paraInstante, roteiroAMostrar } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { lerFazendaDaEntrega } from './leitorDaVersaoParaEntregaSupabase.ts';
import { roteiroComPerguntas } from './versoesDoRoteiroSupabase.ts';

async function lerLinhaDaVisita(cliente: ClienteDoServidor, chave: ChaveDaVisitaParaEntrega) {
  const lida = await cliente
    .from('visita')
    .select('*')
    .eq('id', chave.visitaId)
    .eq('fazenda_id', chave.fazendaId)
    .maybeSingle();
  if (lida.error !== null) throw new ErroInterno(`falha ao ler a visita: ${lida.error.code}`);
  if (lida.data === null) return undefined;
  const linha = esquemaDaLinhaDaVisita.safeParse(lida.data);
  if (!linha.success) throw new ErroInterno('visita fora do formato');
  return linha.data;
}

async function lerNomeDoConsultor(cliente: ClienteDoServidor, consultorId: string): Promise<string> {
  const lido = await cliente.from('usuario').select('nome').eq('id', consultorId).single();
  if (lido.error !== null) throw new ErroInterno(`falha ao ler o consultor da visita: ${lido.error.code}`);
  return lido.data.nome;
}

export function criarLeitorDaVisitaParaEntregaSupabase(cliente: ClienteDoServidor): LeitorDaVisitaParaEntrega {
  return {
    lerVisita: async (chave): Promise<VisitaLidaParaEntrega | undefined> => {
      const visita = await lerLinhaDaVisita(cliente, chave);
      if (visita === undefined) return undefined;
      if (visita.situacao !== 'concluida' || visita.checkoutEm === null) return { situacao: 'sem_checkout' };
      const dia = criarDiaDaFazenda(visita.dia);
      if (!dia.ok) throw new ErroInterno('visita com dia inválido');
      const [fazenda, consultor, roteiro] = await Promise.all([
        lerFazendaDaEntrega(cliente, chave.fazendaId),
        lerNomeDoConsultor(cliente, visita.consultorId),
        roteiroComPerguntas(cliente, visita.roteiro),
      ]);
      return {
        situacao: 'concluida',
        visita: {
          id: visita.id,
          fazendaId: visita.fazendaId,
          fazenda,
          consultor,
          dia: dia.valor,
          objetivo: visita.objetivo,
          relatorio: visita.relatorio,
          roteiro: roteiroAMostrar(roteiro).map(({ item, resposta, observacao }) => ({ item, resposta, observacao })),
          checkoutEm: paraInstante(Date.parse(visita.checkoutEm)),
        },
      };
    },
  };
}
