import type {
  AutoresDoCampo,
  FalhaDaGravacaoDoLancamento,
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
import { lerAutorComAtivo } from './leitorDoUsuarioSupabase.ts';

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

const codigosDaRecusa = z.enum(['autor_fora_do_aparelho', 'autor_de_outra_fazenda', 'fora_da_janela_do_campo']);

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
  const lido = esquemaDoLancamentoDoCampo.safeParse({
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
  if (!lido.success) throw new ErroInterno(`evento ${linha.id} fora do formato do campo`);
  const lancamento = converterParaAVersaoAtual(lido.data);
  if ('codigo' in lancamento) throw new ErroInterno(`evento ${linha.id} com ${lancamento.codigo}`);
  return { lancamento, autorId: linha.autor_id, situacao: linha.situacao };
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

function gravar(cliente: ClienteDoServidor): RepositorioDosLancamentos['gravar'] {
  return async (gravacao) => {
    const { lancamento, autorId, sessaoId, aparelhoId, decisao, motivoDaRevisao, agregados, efeitos, sequencia } =
      gravacao;
    const { data, error, status } = await cliente.rpc('gravar_lancamento_do_campo_em_nome', {
      p_evento: emJson(lancamento),
      p_autor_id: autorId,
      p_sessao_id: sessaoId,
      p_aparelho_id: aparelhoId,
      p_decisao: decisao,
      p_detalhe: emJson(motivoDaRevisao ?? {}),
      p_agregados: [...agregados],
      p_efeitos: emJson(efeitos ?? {}),
      p_sequencia: sequencia,
    });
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

function autores(cliente: ClienteDoServidor): AutoresDoCampo {
  return {
    lerAutor: async (usuarioId) => {
      try {
        return sucesso(await lerAutorComAtivo(cliente, usuarioId));
      } catch {
        return falha({ codigo: 'falha_no_servidor' });
      }
    },
    lerParDoAparelho: async ({ aparelhoId, usuarioId, fazendaId }) => {
      const { data, error, status } = await cliente
        .from('aparelho_da_pessoa')
        .select('registrado_em')
        .match({ aparelho_id: aparelhoId, usuario_id: usuarioId, fazenda_id: fazendaId })
        .maybeSingle();
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(data === null ? null : { registradoEm: new Date(data.registrado_em).toISOString() });
    },
    registrarAparelho: async ({ aparelhoId, usuarioId }) => {
      const { data, error, status } = await cliente.rpc('registrar_aparelho_da_pessoa', {
        p_aparelho_id: aparelhoId,
        p_usuario_id: usuarioId,
      });
      if (error !== null) return falha(falhaDoSupabase(status));
      return sucesso(typeof data === 'number' ? data : 0);
    },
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

export function criarAutoresDoCampoSupabase(cliente: ClienteDoServidor): AutoresDoCampo {
  return autores(cliente);
}
