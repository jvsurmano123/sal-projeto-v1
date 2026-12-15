import type {
  FalhaDaDecisaoNoBanco,
  FalhaDaGravacaoDoLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  LancamentoParaDecidir,
  RepositorioDosLancamentos,
} from '@central/aplicacao';
import {
  converterParaAVersaoAtual,
  esquemaDoLancamentoDoCampo,
  esquemaDoPacoteDoCampo,
  type Json,
} from '@central/contratos';
import { ErroInterno, falha, sucesso, type Resultado } from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';

const situacaoDoEvento = z.enum(['aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado']);

const respostaDaGravacao = z.object({
  situacao: z.union([situacaoDoEvento, z.literal('refazer')]),
  repetido: z.boolean().optional(),
});

const respostaDaGravacaoEmNome = z.object({
  situacao: z.union([situacaoDoEvento, z.literal('refazer'), z.literal('recusado')]),
  repetido: z.boolean().optional(),
  erro: z.string().optional(),
});

const codigosDaRecusa = z.enum([
  'autor_fora_do_aparelho',
  'autor_de_outra_fazenda',
  'fora_da_janela_do_campo',
  'lancamento_apos_desativacao',
  'reenvio_invalido',
]);

const linhaDoEvento = z.object({
  id: z.string(),
  fazenda_id: z.string(),
  tipo: z.string(),
  dia_fato: z.string(),
  registrado_em: z.string(),
  sincronizado_em: z.string(),
  autor_id: z.string(),
  versoes_conhecidas: z.unknown(),
  payload: z.unknown(),
  payload_versao: z.number(),
  situacao: situacaoDoEvento,
  regra_versao: z.string(),
});

export const COLUNAS_DO_EVENTO =
  'id, fazenda_id, tipo, dia_fato, registrado_em, sincronizado_em, autor_id, versoes_conhecidas, payload, payload_versao, situacao, regra_versao';

function emJson(valor: unknown): Json {
  const texto = JSON.stringify(valor);
  return z.json().parse(JSON.parse(texto));
}

function tipoDoCampo(linha: z.infer<typeof linhaDoEvento>): string {
  const payload = linha.payload;
  const corrige = typeof payload === 'object' && payload !== null && 'corrigeLancamentoId' in payload;
  return linha.tipo === 'correcao' && corrige ? 'distribuicao' : linha.tipo;
}

export function lancamentoDaLinha(valor: unknown): LancamentoParaDecidir {
  const linha = linhaDoEvento.parse(valor);
  const lido = esquemaDoLancamentoDoCampo.safeParse({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    diaFato: linha.dia_fato,
    registradoEm: new Date(linha.registrado_em).toISOString(),
    payloadVersao: linha.payload_versao,
    regraVersao: linha.regra_versao,
    versoesConhecidas: linha.versoes_conhecidas,
    tipo: tipoDoCampo(linha),
    payload: linha.payload,
  });
  if (!lido.success) throw new ErroInterno(`evento ${linha.id} fora do formato do campo`);
  const lancamento = converterParaAVersaoAtual(lido.data);
  if ('codigo' in lancamento) throw new ErroInterno(`evento ${linha.id} com ${lancamento.codigo}`);
  return {
    lancamento,
    autorId: linha.autor_id,
    situacao: linha.situacao,
    gravadoEm: new Date(linha.sincronizado_em).toISOString(),
  };
}

function lerPacote(cliente: ClienteDoServidor): RepositorioDosLancamentos['lerPacote'] {
  return async (fazendaId) => {
    const { data, error, status } = await cliente.rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
    if (error !== null) return falha(falhaDoSupabase(status));
    if (data === null) return sucesso(null);
    return sucesso(esquemaDoPacoteDoCampo.parse(data));
  };
}

function resultadoDaGravacao(data: unknown): Resultado<LancamentoGravado | 'refazer', FalhaDaGravacaoDoLancamento> {
  const resposta = respostaDaGravacaoEmNome.parse(data);
  if (resposta.situacao === 'refazer') return sucesso(resposta.situacao);
  if (resposta.situacao === 'recusado') {
    const codigo = codigosDaRecusa.safeParse(resposta.erro);
    if (!codigo.success) return falha({ codigo: 'falha_no_servidor' });
    return falha({ codigo: codigo.data });
  }
  return sucesso({
    situacao: resposta.situacao,
    repeticao: resposta.repetido === true ? 'ja_gravado' : 'primeira_vez',
  });
}

function argumentosDaGravacao(gravacao: GravacaoDoLancamento) {
  const {
    lancamento,
    autorId,
    sessaoId,
    aparelhoId,
    segredoHash,
    decisao,
    motivoDaRevisao,
    agregados,
    efeitos,
    sequencia,
  } = gravacao;
  return {
    p_evento: emJson(lancamento),
    p_autor_id: autorId,
    p_sessao_id: sessaoId,
    p_aparelho_id: aparelhoId,
    p_decisao: decisao,
    p_detalhe: emJson({ ...(motivoDaRevisao ?? {}), autor_declarado: motivoDaRevisao?.autor_declarado ?? autorId }),
    p_agregados: [...agregados],
    p_efeitos: emJson(efeitos ?? {}),
    p_segredo_hash: segredoHash,
    p_sequencia: sequencia,
  };
}

function gravar(cliente: ClienteDoServidor): RepositorioDosLancamentos['gravar'] {
  return async (gravacao) => {
    const { data, error, status } = await cliente.rpc(
      'gravar_lancamento_do_campo_em_nome',
      argumentosDaGravacao(gravacao),
    );
    if (error?.code === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return falha({ codigo: 'chave_reutilizada' });
    if (error !== null) return falha(falhaDoSupabase(status));
    return resultadoDaGravacao(data);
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

function registrarNegativa(cliente: ClienteDoServidor): RepositorioDosLancamentos['registrarNegativa'] {
  return async (negativa) => {
    const { error, status } = await cliente.rpc('registrar_negativa_de_decisao', {
      p_fazenda_id: negativa.fazendaId,
      p_evento_id: negativa.eventoId,
      p_decisor_id: negativa.decisorId,
      p_codigo: negativa.codigo,
    });
    return error === null ? sucesso(null) : falha(falhaDoSupabase(status));
  };
}

const SEM_PERMISSAO_NO_BANCO = '42501';
const REGRA_DO_BANCO = '23514';

function falhaDoAjuste(codigo: string | undefined, status: number): FalhaDaDecisaoNoBanco {
  if (codigo === SEM_PERMISSAO_NO_BANCO) return { codigo: 'sem_permissao' };
  if (codigo === REGRA_DO_BANCO) return { codigo: 'decisao_recusada_pelo_banco' };
  return falhaDoSupabase(status);
}

function ajustar(cliente: ClienteDoServidor): RepositorioDosLancamentos['decidir'] {
  return async (decisao) => {
    if (decisao.correcaoId === undefined) return falha({ codigo: 'falha_no_servidor' });
    const { data, error, status } = await cliente.rpc('ajustar_lancamento_do_campo', {
      p_evento_id: decisao.eventoId,
      p_fazenda_id: decisao.fazendaId,
      p_decisor_id: decisao.decisorId,
      p_motivo: decisao.motivo ?? '',
      p_payload_ajustado: emJson(decisao.payloadAjustado ?? {}),
      p_correcao_id: decisao.correcaoId,
      p_agregados: [...decisao.agregados],
      p_efeitos: emJson(decisao.efeitos ?? {}),
      p_sequencia: decisao.sequencia,
      p_decidido_em: decisao.decididoEm,
    });
    return error === null ? sucesso(respostaDaGravacao.parse(data).situacao) : falha(falhaDoAjuste(error.code, status));
  };
}

function decidir(cliente: ClienteDoServidor): RepositorioDosLancamentos['decidir'] {
  const ajustarNoBanco = ajustar(cliente);
  return async (decisao) => {
    if (decisao.decisao === 'ajustado') return ajustarNoBanco(decisao);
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
    registrarNegativa: registrarNegativa(cliente),
  };
}
