import type { LancamentoParaDecidir, RepositorioDosLancamentos } from '@central/aplicacao';
import { esquemaDoLancamentoDoCampo, esquemaDoPacoteDoCampo, type Json } from '@central/contratos';
import { ErroInterno, falha, sucesso } from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';

const situacaoDoEvento = z.enum(['aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado']);

const respostaDaGravacao = z.object({
  situacao: z.union([situacaoDoEvento, z.literal('refazer')]),
  repetido: z.boolean().optional(),
});

const linhaDoEvento = z.object({
  id: z.string(),
  fazenda_id: z.string(),
  tipo: z.string(),
  dia_fato: z.string(),
  registrado_em: z.string(),
  autor_id: z.string(),
  versoes_conhecidas: z.unknown(),
  payload: z.unknown(),
  payload_versao: z.number(),
  situacao: situacaoDoEvento,
  regra_versao: z.string(),
});

const COLUNAS_DO_EVENTO =
  'id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, versoes_conhecidas, payload, payload_versao, situacao, regra_versao';

function emJson(valor: unknown): Json {
  const texto = JSON.stringify(valor);
  return z.json().parse(JSON.parse(texto));
}

function lancamentoDaLinha(valor: unknown): LancamentoParaDecidir {
  const linha = linhaDoEvento.parse(valor);
  const lancamento = esquemaDoLancamentoDoCampo.safeParse({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    diaFato: linha.dia_fato,
    registradoEm: new Date(linha.registrado_em).toISOString(),
    payloadVersao: linha.payload_versao,
    regraVersao: linha.regra_versao,
    versoesConhecidas: linha.versoes_conhecidas,
    tipo: linha.tipo,
    payload: linha.payload,
  });
  if (!lancamento.success) throw new ErroInterno(`evento ${linha.id} fora do formato do campo`);
  return { lancamento: lancamento.data, autorId: linha.autor_id, situacao: linha.situacao };
}

function lerPacote(cliente: ClienteDoServidor): RepositorioDosLancamentos['lerPacote'] {
  return async (fazendaId) => {
    const { data, error, status } = await cliente.rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
    if (error !== null) return falha(falhaDoSupabase(status));
    if (data === null) return sucesso(null);
    return sucesso(esquemaDoPacoteDoCampo.parse(data));
  };
}

function gravar(cliente: ClienteDoServidor): RepositorioDosLancamentos['gravar'] {
  return async (gravacao) => {
    const { lancamento, autorId, aparelhoId, decisao, motivoDaRevisao, agregados, efeitos, sequencia } = gravacao;
    const { data, error, status } = await cliente.rpc('gravar_lancamento_do_campo', {
      p_evento: emJson(lancamento),
      p_autor_id: autorId,
      p_aparelho_id: aparelhoId,
      p_decisao: decisao,
      p_detalhe: emJson(motivoDaRevisao ?? {}),
      p_agregados: [...agregados],
      p_efeitos: emJson(efeitos ?? {}),
      p_sequencia: sequencia,
    });
    if (error?.code === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return falha({ codigo: 'chave_reutilizada' });
    if (error !== null) return falha(falhaDoSupabase(status));
    const { situacao, repetido } = respostaDaGravacao.parse(data);
    if (situacao === 'refazer') return sucesso(situacao);
    return sucesso({ situacao, repeticao: repetido === true ? 'ja_gravado' : 'primeira_vez' });
  };
}

function lerParaDecidir(cliente: ClienteDoServidor): RepositorioDosLancamentos['lerParaDecidir'] {
  return async (fazendaId, eventoId) => {
    const { data, error, status } = await cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', fazendaId)
      .eq('id', eventoId)
      .maybeSingle();
    if (error !== null) return falha(falhaDoSupabase(status));
    return sucesso(data === null ? null : lancamentoDaLinha(data));
  };
}

function decidir(cliente: ClienteDoServidor): RepositorioDosLancamentos['decidir'] {
  return async (decisao) => {
    const { data, error, status } = await cliente.rpc('decidir_lancamento_do_campo', {
      p_evento_id: decisao.eventoId,
      p_fazenda_id: decisao.fazendaId,
      p_decisor_id: decisao.decisorId,
      p_decisao: decisao.decisao,
      p_motivo: decisao.motivo ?? '',
      p_agregados: [...decisao.agregados],
      p_efeitos: emJson(decisao.efeitos ?? {}),
      p_sequencia: decisao.sequencia,
      p_decidido_em: decisao.decididoEm,
    });
    return error === null ? sucesso(respostaDaGravacao.parse(data).situacao) : falha(falhaDoSupabase(status));
  };
}

export function criarRepositorioDosLancamentosSupabase(cliente: ClienteDoServidor): RepositorioDosLancamentos {
  return {
    lerPacote: lerPacote(cliente),
    gravar: gravar(cliente),
    lerParaDecidir: lerParaDecidir(cliente),
    decidir: decidir(cliente),
  };
}
