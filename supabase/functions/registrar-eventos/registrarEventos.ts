import type { ErroDeRegistrarLancamento } from '@central/aplicacao';
import {
  errosDaEntradaInvalida,
  esquemaDeRegistrarEventos,
  esquemaDoLancamentoDoCampo,
  type EventoRegistradoNaResposta,
  type EventosRegistrados,
  type RegistrarEventos,
} from '@central/contratos';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { ContextoDaRequisicao, DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

type Remessa = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly aparelhoId: string;
  readonly log: ContextoDaRequisicao['log'];
};

type EventoDaRemessa = { readonly posicao: number; readonly informado: unknown };

function idInformado(informado: unknown): string | null {
  if (typeof informado !== 'object' || informado === null || !('id' in informado)) return null;
  return typeof informado.id === 'string' ? informado.id : null;
}

function semGravar(
  { posicao, informado }: EventoDaRemessa,
  situacao: 'recusado' | 'nao_processado',
  erro: NonNullable<EventoRegistradoNaResposta['erro']>,
): EventoRegistradoNaResposta {
  return { posicao, id: idInformado(informado), situacao, repeticao: 'primeira_vez', erro };
}

function naoGravou(evento: EventoDaRemessa, erro: ErroDeRegistrarLancamento): EventoRegistradoNaResposta {
  const ehPassageiro = erro.codigo === 'sem_conexao' || erro.codigo === 'falha_no_servidor';
  return semGravar(evento, ehPassageiro ? 'nao_processado' : 'recusado', { codigo: erro.codigo, campo: null });
}

async function registrarUm(
  servidor: ServidorDosLancamentos,
  remessa: Remessa,
  evento: EventoDaRemessa,
): Promise<EventoRegistradoNaResposta> {
  const lido = esquemaDoLancamentoDoCampo.safeParse(evento.informado);
  if (!lido.success) {
    const [{ campo = null }] = errosDaEntradaInvalida(lido.error);
    return semGravar(evento, 'recusado', { codigo: 'lancamento_invalido', campo });
  }
  const { usuario, fazendaId, aparelhoId } = remessa;
  if (lido.data.fazendaId !== fazendaId)
    return semGravar(evento, 'recusado', { codigo: 'lancamento_de_outra_fazenda', campo: 'fazendaId' });
  const gravado = await servidor.registrarLancamento({ usuario, aparelhoId, lancamento: lido.data });
  if (!gravado.ok) return naoGravou(evento, gravado.erro);
  return { posicao: evento.posicao, id: lido.data.id, erro: null, ...gravado.valor };
}

async function registrarSemDerrubar(
  servidor: ServidorDosLancamentos,
  remessa: Remessa,
  evento: EventoDaRemessa,
): Promise<EventoRegistradoNaResposta> {
  try {
    return await registrarUm(servidor, remessa, evento);
  } catch (erro) {
    remessa.log.relatarErro('lançamento do campo com defeito', {
      erroTipo: erro instanceof Error ? erro.name : typeof erro,
    });
    return semGravar(evento, 'nao_processado', { codigo: 'falha_no_servidor', campo: null });
  }
}

export function definirRegistrarEventos(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<RegistrarEventos, EventosRegistrados> {
  return {
    nome: 'registrar-eventos',
    entrada: esquemaDeRegistrarEventos,
    executar: async ({ fazendaId, aparelhoId, eventos }, { usuario, log }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const resultados: EventoRegistradoNaResposta[] = [];
      for (const [posicao, informado] of eventos.entries()) {
        const remessa = { usuario: autor, fazendaId, aparelhoId, log };
        resultados.push(await registrarSemDerrubar(servidor, remessa, { posicao, informado }));
      }
      return sucesso({ resultados });
    },
  };
}
