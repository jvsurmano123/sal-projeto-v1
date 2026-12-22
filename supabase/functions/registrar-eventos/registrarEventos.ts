import type { ErroDeRegistrarLancamento, ResultadoDeUmLancamento } from '@central/aplicacao';
import {
  converterParaAVersaoAtual,
  errosDaEntradaInvalida,
  esquemaDeRegistrarEventos,
  esquemaDoLancamentoDoCampo,
  esquemaDoLancamentoNaVersao,
  versaoDoPayload,
  type EventoRegistradoNaResposta,
  type EventosRegistrados,
  type RegistrarEventos,
} from '@central/contratos';
import {
  dependeDeAlgum,
  sucesso,
  type LancamentoDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { ContextoDaRequisicao, DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import { hashDoSegredo } from '../_compartilhado/segredoDoAparelho.ts';

type Remessa = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly aparelhoId: string;
  readonly log: ContextoDaRequisicao['log'];
};

type EventoDaRemessa = { readonly posicao: number; readonly informado: unknown };

type Valido = { readonly posicao: number; readonly lancamento: LancamentoDoCampo };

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
  const ehPassageiro =
    erro.codigo === 'sem_conexao' || erro.codigo === 'falha_no_servidor' || erro.codigo === 'autor_fora_do_aparelho';
  return semGravar(evento, ehPassageiro ? 'nao_processado' : 'recusado', { codigo: erro.codigo, campo: null });
}

function campoInvalido(informado: unknown): string | null {
  const invalido = esquemaDoLancamentoDoCampo.safeParse(informado);
  if (invalido.success) return 'payloadVersao';
  const [{ campo = null }] = errosDaEntradaInvalida(invalido.error);
  return campo;
}

function lancamentoDoEvento(
  evento: EventoDaRemessa,
  fazendaId: string,
): EventoRegistradoNaResposta | LancamentoDoCampo {
  const versao = versaoDoPayload(evento.informado);
  const esquema = versao === null ? undefined : esquemaDoLancamentoNaVersao(versao);
  if (versao === null) {
    return semGravar(evento, 'recusado', { codigo: 'lancamento_invalido', campo: campoInvalido(evento.informado) });
  }
  if (esquema === undefined) {
    return semGravar(evento, 'recusado', { codigo: 'payload_versao_desconhecida', campo: 'payloadVersao' });
  }
  const lido = esquema.safeParse(evento.informado);
  if (!lido.success) {
    const [{ campo = null }] = errosDaEntradaInvalida(lido.error);
    return semGravar(evento, 'recusado', { codigo: 'lancamento_invalido', campo });
  }
  if (lido.data.fazendaId !== fazendaId) {
    return semGravar(evento, 'recusado', { codigo: 'lancamento_de_outra_fazenda', campo: 'fazendaId' });
  }
  const convertido = converterParaAVersaoAtual(lido.data);
  if ('codigo' in convertido) {
    return semGravar(evento, 'recusado', { codigo: convertido.codigo, campo: 'payloadVersao' });
  }
  return convertido;
}

function lancamentoSemParados(
  evento: EventoDaRemessa,
  fazendaId: string,
  parados: Set<string>,
): EventoRegistradoNaResposta | LancamentoDoCampo {
  const lido = lancamentoDoEvento(evento, fazendaId);
  const espera = !('erro' in lido) && dependeDeAlgum(lido, parados);
  const id = idInformado(evento.informado);
  if (('erro' in lido || espera) && id !== null) parados.add(id);
  return espera ? semGravar(evento, 'nao_processado', { codigo: 'falha_no_servidor', campo: null }) : lido;
}

function separarEventos(eventos: ReadonlyArray<unknown>, fazendaId: string) {
  const resultados = new Map<number, EventoRegistradoNaResposta>();
  const validos: Valido[] = [];
  const parados = new Set<string>();
  for (const [posicao, informado] of eventos.entries()) {
    const lido = lancamentoSemParados({ posicao, informado }, fazendaId, parados);
    if ('erro' in lido) resultados.set(posicao, lido);
    else validos.push({ posicao, lancamento: lido });
  }
  return { resultados, validos };
}

function falhaDaRemessa(validos: ReadonlyArray<Valido>, codigo: string): ReadonlyArray<EventoRegistradoNaResposta> {
  return validos.map(({ posicao, lancamento }) =>
    semGravar({ posicao, informado: lancamento }, 'nao_processado', { codigo, campo: null }),
  );
}

function montarResposta(
  resultados: ReadonlyMap<number, EventoRegistradoNaResposta>,
  validos: ReadonlyArray<Valido>,
  gravados: ReadonlyArray<ResultadoDeUmLancamento>,
): EventoRegistradoNaResposta[] {
  const doLote = validos.flatMap(({ posicao, lancamento }, indice): EventoRegistradoNaResposta[] => {
    const gravado = gravados[indice];
    if (gravado === undefined)
      return [
        semGravar({ posicao, informado: lancamento }, 'nao_processado', { codigo: 'falha_no_servidor', campo: null }),
      ];
    if (!gravado.ok) return [naoGravou({ posicao, informado: lancamento }, gravado.erro)];
    const { situacao, repeticao, causaDaRevisao = null } = gravado.valor;
    return [{ posicao, id: lancamento.id, situacao, repeticao, erro: causaDaRevisao }];
  });
  return [...resultados.values(), ...doLote].sort((a, b) => a.posicao - b.posicao);
}

function resultadosDaFalha(
  resultados: ReadonlyMap<number, EventoRegistradoNaResposta>,
  validos: ReadonlyArray<Valido>,
): EventoRegistradoNaResposta[] {
  return [...resultados.values(), ...falhaDaRemessa(validos, 'falha_no_servidor')].sort(
    (a, b) => a.posicao - b.posicao,
  );
}

function relatarDefeito(log: Remessa['log']) {
  return (erro: unknown): void => {
    log.relatarErro('lançamento do campo com defeito', {
      erroTipo: erro instanceof Error ? erro.name : typeof erro,
    });
  };
}

async function executarRemessa(
  servidor: ServidorDosLancamentos,
  { fazendaId, aparelhoId, segredoDoAparelho, eventos }: RegistrarEventos,
  { usuario, log }: ContextoDaRequisicao,
): Promise<Resultado<EventosRegistrados, FalhaNaFuncao>> {
  const segredoHash = segredoDoAparelho === undefined ? null : await hashDoSegredo(segredoDoAparelho);
  const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
  const aparelho = await servidor.registrarAparelho({
    aparelhoId,
    usuarioId: usuario.id,
    segredoHash: segredoHash ?? '',
  });
  if (!aparelho.ok) log.relatarErro('aparelho da pessoa não registrado', { erroTipo: aparelho.erro.codigo });
  const remessa: Remessa = { usuario: autor, fazendaId, aparelhoId, log };
  const { resultados, validos } = separarEventos(eventos, fazendaId);
  try {
    const gravados = await servidor.registrarLancamentos({
      usuario: remessa.usuario,
      aparelhoId,
      segredoHash: segredoHash ?? undefined,
      lancamentos: validos.map(({ lancamento }) => lancamento),
      aoFalhar: relatarDefeito(log),
    });
    return sucesso({ resultados: montarResposta(resultados, validos, gravados) });
  } catch (erro) {
    relatarDefeito(log)(erro);
    return sucesso({ resultados: resultadosDaFalha(resultados, validos) });
  }
}

export function definirRegistrarEventos(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<RegistrarEventos, EventosRegistrados> {
  return {
    nome: 'registrar-eventos',
    entrada: esquemaDeRegistrarEventos,
    executar: (entrada, contexto) => executarRemessa(servidor, entrada, contexto),
  };
}
